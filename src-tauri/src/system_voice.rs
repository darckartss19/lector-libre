//! One local process per short utterance. Book text goes only to stdin.
use serde_json::{json, Value};
use std::{
    io::Write,
    process::{Child, Command, Stdio},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tauri::{Emitter, Manager};

#[cfg(target_os = "macos")]
const ENGINE: &str = "/usr/bin/say";
#[cfg(target_os = "linux")]
const ENGINE: &str = "/usr/bin/espeak-ng";

#[derive(Clone, Debug)]
struct Voice {
    language: String,
    name: String,
    selector: String,
}
impl Voice {
    fn id(&self) -> String {
        format!("system:{}:{}", self.language, self.selector)
    }
}

fn mac_voice(row: &str) -> Option<Voice> {
    let line = row.split('#').next()?.trim();
    let (name, locale) = line.rsplit_once(char::is_whitespace)?;
    let name = name.trim();
    if name.is_empty() || !locale.contains('_') {
        return None;
    }
    Some(Voice {
        language: locale.replace('_', "-"),
        name: name.to_owned(),
        selector: name.to_owned(),
    })
}

fn linux_voice(row: &str) -> Option<Voice> {
    let mut fields = row.split_whitespace();
    fields.next()?.parse::<u8>().ok()?;
    let lang = fields.next()?;
    fields.next()?;
    let name = fields.next()?;
    if !lang.starts_with(|c: char| c.is_ascii_alphabetic())
        || !lang.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return None;
    }
    Some(Voice {
        language: lang.to_owned(),
        name: name.replace('_', " "),
        selector: lang.to_owned(),
    })
}

fn discover() -> Vec<Voice> {
    let args: &[&str] = if cfg!(target_os = "macos") {
        &["-v", "?"]
    } else {
        &["--voices"]
    };
    let Ok(output) = Command::new(ENGINE)
        .args(args)
        .stdin(Stdio::null())
        .output()
    else {
        return vec![];
    };
    if !output.status.success() {
        return vec![];
    }
    let parse = if cfg!(target_os = "macos") {
        mac_voice
    } else {
        linux_voice
    };
    let mut seen = std::collections::HashSet::new();
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(parse)
        .filter(|v| seen.insert(v.id()))
        .collect()
}

fn command_for(voice: &Voice, rate: f64) -> Result<Command, String> {
    if !(0.5..=3.0).contains(&rate) {
        return Err("Velocidad de lectura no válida.".into());
    }
    let mut cmd = Command::new(ENGINE);
    let speed = (rate * 175.0).round().to_string();
    cmd.arg("-v").arg(&voice.selector);
    if cfg!(target_os = "macos") {
        cmd.arg("-r").arg(speed);
    } else {
        cmd.args(["-b", "1", "-s", &speed, "--stdin"]);
    }
    cmd.stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    Ok(cmd)
}

fn start(cmd: &mut Command, text: &str) -> Result<Child, String> {
    if text.trim().is_empty() || text.len() > 6144 {
        return Err("Fragmento de lectura no válido.".into());
    }
    // Do not interpret embedded speech directives or phoneme commands from a document.
    let plain = text.replace(['[', ']', '\0'], " ");
    let mut child = cmd
        .spawn()
        .map_err(|_| "No se pudo iniciar el motor local de voz.")?;
    if child
        .stdin
        .take()
        .is_none_or(|mut input| input.write_all(plain.as_bytes()).is_err())
    {
        let _ = child.kill();
        let _ = child.wait();
        return Err("No se pudo enviar el texto al motor de voz.".into());
    }
    Ok(child)
}

#[derive(Default)]
struct Playback {
    voices: Vec<Voice>,
    active: Option<(uuid::Uuid, Child)>,
}
impl Playback {
    fn stop(&mut self) {
        if let Some((_, mut child)) = self.active.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }

    fn finish(&mut self, key: uuid::Uuid, timed_out: bool) -> Option<Value> {
        let Some((current, child)) = self.active.as_mut() else {
            return Some(json!({"cancelled":true}));
        };
        if *current != key {
            return Some(json!({"cancelled":true}));
        }
        match child.try_wait() {
            Ok(None) if !timed_out => None,
            Ok(Some(status)) if status.success() => {
                self.active = None;
                Some(json!({"cancelled":false}))
            }
            _ => {
                self.stop();
                Some(
                    json!({"error":"El motor de voz no pudo terminar la lectura. Comprueba la voz y la salida de audio."}),
                )
            }
        }
    }
}
impl Drop for Playback {
    fn drop(&mut self) {
        self.stop()
    }
}

#[derive(Default)]
pub struct Speech(Arc<Mutex<Playback>>);

pub fn cancel_running(app: &tauri::AppHandle) {
    if let Ok(mut state) = app.state::<Speech>().0.lock() {
        state.stop()
    }
}

pub fn execute(app: tauri::AppHandle, command: Value) -> Result<Value, String> {
    let shared = app.state::<Speech>().0.clone();
    let action = command["action"].as_str().unwrap_or_default();
    if action == "voices" {
        let voices = discover();
        let list:Vec<_>=voices.iter().map(|v|json!({"id":v.id(),"name":v.name,"language":v.language,"engine":"system","installed":true})).collect();
        shared.lock().map_err(|e| e.to_string())?.voices = voices;
        return Ok(Value::Array(list));
    }
    if action == "cancel" {
        cancel_running(&app);
        return Ok(Value::Null);
    }
    if action != "speak" {
        return Err("Acción de voz desconocida.".into());
    }
    let id = command["id"]
        .as_str()
        .filter(|s| !s.is_empty() && s.len() <= 256)
        .ok_or("Identificador de voz no válido.")?
        .to_owned();
    let key = uuid::Uuid::new_v4();
    {
        let mut playback = shared.lock().map_err(|e| e.to_string())?;
        let voice = playback
            .voices
            .iter()
            .find(|v| command["voice"] == v.id())
            .ok_or("Actualiza la lista de voces instaladas.")?;
        let mut cmd = command_for(voice, command["rate"].as_f64().unwrap_or(1.0))?;
        playback.stop();
        let child = start(&mut cmd, command["text"].as_str().unwrap_or_default())?;
        playback.active = Some((key, child));
    }
    std::thread::spawn(move || {
        let start = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(30));
            let Ok(mut state) = shared.lock() else { return };
            if let Some(mut result) = state.finish(key, start.elapsed() > Duration::from_secs(180))
            {
                drop(state);
                result["type"] = json!("completed");
                result["id"] = json!(id);
                let _ = app.emit("speech-event", result);
                return;
            }
        }
    });
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn voice_names_and_languages() {
        let mac = mac_voice("  Mónica (Mejorada)    es_ES    # Hola").unwrap();
        assert_eq!(mac.name, "Mónica (Mejorada)");
        assert_eq!(mac.language, "es-ES");
        let linux = linux_voice(" 5 es-419 --/M Spanish_(Latin_America) roa/es-419").unwrap();
        assert_eq!(linux.selector, "es-419");
        assert!(linux_voice("Pty Language Age/Gender VoiceName File").is_none());
        assert!(mac_voice("garbage").is_none());
        assert!(command_for(&mac, 4.0).is_err());
    }
    #[test]
    fn cancelling_a_request_cannot_finish_its_replacement() {
        let key = uuid::Uuid::new_v4();
        let child = Command::new("/bin/sleep").arg("10").spawn().unwrap();
        let mut p = Playback {
            active: Some((key, child)),
            ..Default::default()
        };
        assert!(p.finish(key, false).is_none());
        assert_eq!(
            p.finish(uuid::Uuid::new_v4(), false).unwrap()["cancelled"],
            true
        );
        assert!(p.active.is_some());
        p.stop();
        assert_eq!(p.finish(key, false).unwrap()["cancelled"], true);
    }
    #[test]
    fn local_engine_synthesizes_without_speakers() {
        if std::env::var_os("LECTOR_TEST_SYSTEM_VOICE").is_none() {
            return;
        }
        let voices = discover();
        let v = voices
            .iter()
            .find(|v| v.language.starts_with("es"))
            .or_else(|| voices.first())
            .expect("No hay voces instaladas");
        let file = std::env::temp_dir().join(format!(
            "lector-{}.{}",
            uuid::Uuid::new_v4(),
            if cfg!(target_os = "macos") {
                "aiff"
            } else {
                "wav"
            }
        ));
        let mut cmd = command_for(v, 1.1).unwrap();
        cmd.arg(if cfg!(target_os = "macos") {
            "-o"
        } else {
            "-w"
        })
        .arg(&file);
        let mut child = start(&mut cmd, "Lectura en voz alta. Una página más.").unwrap();
        let status = child.wait().unwrap();
        let size = std::fs::metadata(&file).map(|m| m.len()).unwrap_or(0);
        let _ = std::fs::remove_file(file);
        assert!(
            status.success() && size > 2048,
            "No se generó la muestra local"
        );
    }
}
