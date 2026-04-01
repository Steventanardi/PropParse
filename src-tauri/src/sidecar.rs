use std::sync::Mutex;
use once_cell::sync::Lazy;
use std::process::Child;
use tauri::Manager;

static LLAMA_PROCESS: Lazy<Mutex<Option<Child>>> = Lazy::new(|| Mutex::new(None));

pub async fn start_llama_server(app: &tauri::AppHandle, port: u16) -> Result<(), String> {
    // Stop any existing process
    stop_llama_server().await;

    // Resolve the model path from resources
    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| format!("Failed to get resource dir: {}", e))?;

    let model_path = resource_dir.join("models").join("model.gguf");

    if !model_path.exists() {
        return Err(format!(
            "Model file not found at: {}. Please run the download script first.",
            model_path.display()
        ));
    }

    // Resolve the llama-server binary path
    let binary_dir = resource_dir.join("binaries");
    let binary_path = if cfg!(target_os = "windows") {
        binary_dir.join("llama-server.exe")
    } else {
        binary_dir.join("llama-server")
    };

    if !binary_path.exists() {
        return Err(format!(
            "llama-server binary not found at: {}",
            binary_path.display()
        ));
    }

    // Spawn the llama-server process
    let child = std::process::Command::new(&binary_path)
        .args([
            "-m",
            model_path.to_str().unwrap_or(""),
            "--port",
            &port.to_string(),
            "-c",
            "2048",
            "-ngl",
            "0",
            "--threads",
            &num_cpus().to_string(),
        ])
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn llama-server: {}", e))?;

    let mut proc = LLAMA_PROCESS.lock().map_err(|e| e.to_string())?;
    *proc = Some(child);

    Ok(())
}

pub async fn wait_for_server(port: u16, timeout_secs: u64) -> Result<(), String> {
    let url = format!("http://127.0.0.1:{}/health", port);
    let client = reqwest::Client::new();
    let start = std::time::Instant::now();

    loop {
        if start.elapsed().as_secs() > timeout_secs {
            return Err("Server startup timed out".to_string());
        }

        match client.get(&url).send().await {
            Ok(resp) if resp.status().is_success() => {
                return Ok(());
            }
            _ => {
                tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            }
        }
    }
}

pub async fn stop_llama_server() {
    if let Ok(mut proc) = LLAMA_PROCESS.lock() {
        if let Some(ref mut child) = *proc {
            let _ = child.kill();
            let _ = child.wait();
        }
        *proc = None;
    }
}

fn num_cpus() -> usize {
    std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(4)
}
