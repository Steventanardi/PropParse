mod sidecar;

use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PropertyListing {
    pub location: String,
    pub property_type: String,
    pub land_size: String,
    pub building_size: String,
    pub bedrooms: String,
    pub bathrooms: String,
    pub price: String,
    pub contact: String,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerStatus {
    pub status: String, // "starting", "ready", "error", "stopped"
    pub message: String,
}

pub struct AppState {
    pub server_status: Mutex<ServerStatus>,
    pub server_port: u16,
}

#[tauri::command]
async fn get_server_status(state: tauri::State<'_, AppState>) -> Result<ServerStatus, String> {
    let status = state.server_status.lock().map_err(|e| e.to_string())?;
    Ok(status.clone())
}

#[tauri::command]
async fn start_llm_server(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<ServerStatus, String> {
    // Update status to starting
    {
        let mut status = state.server_status.lock().map_err(|e| e.to_string())?;
        *status = ServerStatus {
            status: "starting".to_string(),
            message: "Initializing LLM server...".to_string(),
        };
    }

    let port = state.server_port;

    // Start the sidecar
    match sidecar::start_llama_server(&app, port).await {
        Ok(_) => {
            // Wait for server to be ready
            match sidecar::wait_for_server(port, 30).await {
                Ok(_) => {
                    let new_status = ServerStatus {
                        status: "ready".to_string(),
                        message: "LLM server ready".to_string(),
                    };
                    let mut status = state.server_status.lock().map_err(|e| e.to_string())?;
                    *status = new_status.clone();
                    Ok(new_status)
                }
                Err(e) => {
                    let new_status = ServerStatus {
                        status: "error".to_string(),
                        message: format!("Server timeout: {}", e),
                    };
                    let mut status = state.server_status.lock().map_err(|e| e.to_string())?;
                    *status = new_status.clone();
                    Ok(new_status)
                }
            }
        }
        Err(e) => {
            let new_status = ServerStatus {
                status: "error".to_string(),
                message: format!("Failed to start: {}", e),
            };
            let mut status = state.server_status.lock().map_err(|e| e.to_string())?;
            *status = new_status.clone();
            Ok(new_status)
        }
    }
}

#[tauri::command]
async fn stop_llm_server(state: tauri::State<'_, AppState>) -> Result<ServerStatus, String> {
    sidecar::stop_llama_server().await;
    let new_status = ServerStatus {
        status: "stopped".to_string(),
        message: "Server stopped".to_string(),
    };
    let mut status = state.server_status.lock().map_err(|e| e.to_string())?;
    *status = new_status.clone();
    Ok(new_status)
}

#[tauri::command]
fn export_csv(listings: Vec<PropertyListing>) -> Result<String, String> {
    let mut csv = String::from("Location,Property Type,Land Size,Building Size,Bedrooms,Bathrooms,Price,Contact,Notes\n");
    for l in &listings {
        csv.push_str(&format!(
            "\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",\"{}\"\n",
            l.location.replace('"', "\"\""),
            l.property_type.replace('"', "\"\""),
            l.land_size.replace('"', "\"\""),
            l.building_size.replace('"', "\"\""),
            l.bedrooms.replace('"', "\"\""),
            l.bathrooms.replace('"', "\"\""),
            l.price.replace('"', "\"\""),
            l.contact.replace('"', "\"\""),
            l.notes.replace('"', "\"\""),
        ));
    }
    Ok(csv)
}

#[tauri::command]
fn export_json(listings: Vec<PropertyListing>) -> Result<String, String> {
    serde_json::to_string_pretty(&listings).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState {
            server_status: Mutex::new(ServerStatus {
                status: "stopped".to_string(),
                message: "Server not started".to_string(),
            }),
            server_port: 8321,
        })
        .invoke_handler(tauri::generate_handler![
            get_server_status,
            start_llm_server,
            stop_llm_server,
            export_csv,
            export_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
