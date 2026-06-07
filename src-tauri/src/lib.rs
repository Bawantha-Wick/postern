use std::collections::HashMap;
use std::time::Instant;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use reqwest::Method;
use base64::prelude::*;
use tauri::Manager;

#[derive(serde::Deserialize)]
struct FormEntry {
    key: String,
    value: String,
    #[serde(rename = "type")]
    entry_type: String, // "text" or "file"
}

#[derive(serde::Deserialize)]
struct RequestSettings {
    timeout_ms: Option<u64>,
    danger_accept_invalid_certs: Option<bool>,
}

#[derive(serde::Deserialize)]
struct RequestPayload {
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body_type: String, // "none", "raw", "urlencoded", "formdata"
    body_raw: Option<String>,
    body_form: Option<Vec<FormEntry>>,
    settings: Option<RequestSettings>,
}

#[derive(serde::Serialize)]
struct ResponsePayload {
    status: u16,
    status_text: String,
    headers: HashMap<String, String>,
    body: String,
    time_ms: u64,
    size_bytes: usize,
    is_binary: bool,
}

#[tauri::command]
async fn execute_request(payload: RequestPayload) -> Result<ResponsePayload, String> {
    // 1. Create client builder
    let mut client_builder = reqwest::Client::builder();

    // Apply settings
    if let Some(settings) = &payload.settings {
        if let Some(timeout) = settings.timeout_ms {
            client_builder = client_builder.timeout(std::time::Duration::from_millis(timeout));
        }
        if let Some(accept_invalid) = settings.danger_accept_invalid_certs {
            client_builder = client_builder.danger_accept_invalid_certs(accept_invalid);
        }
    }

    let client = client_builder.build().map_err(|e| format!("Failed to create HTTP client: {}", e))?;

    // 2. Parse method
    let method = Method::from_bytes(payload.method.to_uppercase().as_bytes())
        .map_err(|e| format!("Invalid HTTP method: {}", e))?;

    // 3. Build request
    let mut req_builder = client.request(method, &payload.url);

    // 4. Add headers
    let mut header_map = HeaderMap::new();
    for (k, v) in payload.headers {
        if k.trim().is_empty() {
            continue;
        }
        let header_name = HeaderName::from_bytes(k.as_bytes())
            .map_err(|e| format!("Invalid header name '{}': {}", k, e))?;
        let header_val = HeaderValue::from_str(&v)
            .map_err(|e| format!("Invalid header value for '{}': {}", k, e))?;
        header_map.insert(header_name, header_val);
    }
    req_builder = req_builder.headers(header_map);

    // 5. Add body
    match payload.body_type.as_str() {
        "raw" => {
            if let Some(raw_body) = payload.body_raw {
                req_builder = req_builder.body(raw_body);
            }
        }
        "urlencoded" => {
            if let Some(form_entries) = payload.body_form {
                let mut params = HashMap::new();
                for entry in form_entries {
                    params.insert(entry.key, entry.value);
                }
                req_builder = req_builder.form(&params);
            }
        }
        "formdata" => {
            if let Some(form_entries) = payload.body_form {
                let mut form = reqwest::multipart::Form::new();
                for entry in form_entries {
                    if entry.entry_type == "file" {
                        let file_path = std::path::Path::new(&entry.value);
                        let file_name = file_path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("file")
                            .to_string();
                        let file_bytes = std::fs::read(file_path)
                            .map_err(|e| format!("Failed to read file '{}': {}", entry.value, e))?;
                        let part = reqwest::multipart::Part::bytes(file_bytes)
                            .file_name(file_name);
                        form = form.part(entry.key, part);
                    } else {
                        form = form.text(entry.key, entry.value);
                    }
                }
                req_builder = req_builder.multipart(form);
            }
        }
        _ => {} // "none" or other
    }

    // 6. Execute request and measure time
    let start_time = Instant::now();
    let res = req_builder.send().await.map_err(|e| format!("Request failed: {}", e))?;
    let duration = start_time.elapsed();

    // 7. Parse response
    let status = res.status().as_u16();
    let status_text = res.status().canonical_reason().unwrap_or("").to_string();

    // Headers
    let mut res_headers = HashMap::new();
    for (k, v) in res.headers() {
        res_headers.insert(k.to_string(), v.to_str().unwrap_or("").to_string());
    }

    // Body content type check
    let content_type = res_headers
        .get("content-type")
        .cloned()
        .unwrap_or_default()
        .to_lowercase();

    let bytes = res.bytes().await.map_err(|e| format!("Failed to read response body: {}", e))?;
    let size_bytes = bytes.len();

    let is_binary = content_type.starts_with("image/") 
        || content_type.starts_with("audio/") 
        || content_type.starts_with("video/") 
        || content_type.contains("octet-stream") 
        || content_type.contains("pdf")
        || content_type.contains("zip")
        || !std::str::from_utf8(&bytes).is_ok();

    let body = if is_binary {
        BASE64_STANDARD.encode(&bytes)
    } else {
        String::from_utf8_lossy(&bytes).into_owned()
    };

    Ok(ResponsePayload {
        status,
        status_text,
        headers: res_headers,
        body,
        time_ms: duration.as_millis() as u64,
        size_bytes,
        is_binary,
    })
}

#[tauri::command]
fn save_app_data(app: tauri::AppHandle, data: serde_json::Value) -> Result<(), String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;
    let file_path = app_dir.join("postern_data.json");
    let file = std::fs::File::create(file_path).map_err(|e| e.to_string())?;
    serde_json::to_writer_pretty(file, &data).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_app_data(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let file_path = app_dir.join("postern_data.json");
    if !file_path.exists() {
        return Ok(serde_json::Value::Null);
    }
    let file = std::fs::File::open(file_path).map_err(|e| e.to_string())?;
    let data = serde_json::from_reader(file).map_err(|e| e.to_string())?;
    Ok(data)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            execute_request,
            save_app_data,
            load_app_data
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
