use std::{
    fs::{self, OpenOptions},
    io::{ErrorKind, Write},
    path::Path,
};
use tauri::{
    ipc::{InvokeBody, Request},
    Manager,
};

#[tauri::command]
fn save_download(app: tauri::AppHandle, request: Request<'_>) -> Result<(), String> {
    let name = request
        .headers()
        .get("x-ems-filename")
        .and_then(|v| v.to_str().ok())
        .filter(|v| {
            v.len() <= 180
                && v.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
                && v.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_' | b'.'))
        })
        .ok_or("Invalid download filename")?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected file bytes".into());
    };
    let folder = app.path().download_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    let filename = Path::new(name);
    let stem = filename
        .file_stem()
        .and_then(|s| s.to_str())
        .ok_or("Invalid download filename")?;
    let ext = filename
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| format!(".{s}"))
        .unwrap_or_default();
    for sequence in 0..10000 {
        let dest = if sequence == 0 {
            folder.join(name)
        } else {
            folder.join(format!("{stem} ({sequence}){ext}"))
        };
        let mut options = OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        match options.open(&dest) {
            Ok(mut file) => {
                let result = file.write_all(bytes).and_then(|_| file.sync_all());
                drop(file);
                if let Err(e) = result {
                    let _ = fs::remove_file(dest);
                    return Err(e.to_string());
                }
                return Ok(());
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("Too many copies in Downloads".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![save_download])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            let dev_url = if tauri::is_dev() {
                app.config().build.dev_url.clone()
            } else {
                None
            };
            tauri::WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
                .on_navigation(move |url| {
                    matches!(
                        (url.scheme(), url.host_str(), url.port()),
                        ("tauri", Some("localhost"), None)
                            | ("http" | "https", Some("tauri.localhost"), None)
                    ) || dev_url
                        .as_ref()
                        .is_some_and(|dev| dev.origin() == url.origin())
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
