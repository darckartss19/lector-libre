use serde::{Deserialize, Serialize};
use std::{io::Read, time::Duration};
use tauri_plugin_opener::OpenerExt;

const RELEASES_PAGE: &str = "https://github.com/darckartss19/lector-libre/releases";
const RELEASES_API: &str =
    "https://api.github.com/repos/darckartss19/lector-libre/releases?per_page=30";
const MAX_RELEASE_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Deserialize, Serialize)]
pub struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
    body: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct Asset {
    name: String,
    state: String,
}

#[tauri::command]
pub async fn check_app_releases() -> Result<Vec<Release>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let response = reqwest::blocking::Client::builder()
            .user_agent("Lector-Libre-Updates")
            .timeout(Duration::from_secs(8))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .and_then(|client| {
                client
                    .get(RELEASES_API)
                    .header(reqwest::header::ACCEPT, "application/vnd.github+json")
                    .send()
            })
            .map_err(|error| error.to_string())?;
        if !response.status().is_success() {
            return Err(format!("GitHub devolvió HTTP {}.", response.status()));
        }
        let mut bytes = Vec::new();
        response
            .take(MAX_RELEASE_BYTES + 1)
            .read_to_end(&mut bytes)
            .map_err(|error| error.to_string())?;
        if bytes.len() as u64 > MAX_RELEASE_BYTES {
            return Err("El listado de GitHub supera el tamaño permitido.".into());
        }
        serde_json::from_slice(&bytes).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn open_app_release(app: tauri::AppHandle, tag: Option<String>) -> Result<(), String> {
    let url = match tag {
        Some(tag)
            if tag.len() <= 80
                && tag
                    .strip_prefix('v')
                    .and_then(|rest| rest.bytes().next())
                    .is_some_and(|b| b.is_ascii_digit())
                && tag
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-')) =>
        {
            format!("{RELEASES_PAGE}/tag/{tag}")
        }
        Some(_) => return Err("La etiqueta de actualización no es válida.".into()),
        None => RELEASES_PAGE.into(),
    };
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|error| error.to_string())
}
