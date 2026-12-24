use std::{io::Read, time::Duration};

#[tauri::command]
pub async fn reading_assistant(prompt: String) -> Result<String, String> {
    if prompt.len() > 65536 || prompt.trim().is_empty() {
        return Err("Fragmento no válido.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let response = reqwest::blocking::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(150))
            .build()
            .and_then(|client| {
                client
                    .post("http://127.0.0.1:11434/api/generate")
                    .json(&serde_json::json!({
                        "model":"qwen3:4b", "prompt":prompt, "think":false,
                        "stream":false, "options":{"num_predict":512,"num_ctx":8192}
                    }))
                    .send()?
                    .error_for_status()
            })
            .map_err(|_| "Ollama local no disponible.")?;
        let mut bytes = Vec::new();
        response
            .take(262144)
            .read_to_end(&mut bytes)
            .map_err(|_| "Respuesta incompleta.")?;
        let value: serde_json::Value =
            serde_json::from_slice(&bytes).map_err(|_| "Respuesta no válida.")?;
        value["response"]
            .as_str()
            .map(str::to_owned)
            .ok_or_else(|| "Respuesta vacía.".to_string())
    })
    .await
    .map_err(|_| "Consulta interrumpida.".to_string())?
}
