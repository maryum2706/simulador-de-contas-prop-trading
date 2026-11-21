import os
import sys
import time
import socket
import webbrowser
import subprocess
import threading

def is_port_in_use(port: int, host: str = "127.0.0.1") -> bool:
    """Verifica se uma porta já está em uso ou se pode ser associada (bind)."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind((host, port))
            return False
        except OSError:
            return True

def find_available_port(start_port: int = 8000, max_tries: int = 30) -> int:
    """Encontra a primeira porta livre a partir de start_port."""
    for port in range(start_port, start_port + max_tries):
        if not is_port_in_use(port):
            return port
    return start_port

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    dist_dir = os.path.join(base_dir, "frontend", "dist")

    print("=" * 75)
    print("   QUANT PROP TRADING SIMULATOR & OVERFITTING LAB 2.0")
    print("   FastAPI Engine + React Institutional Web Application")
    print("=" * 75)

    # 1. Verifica se o build do frontend existe
    if not os.path.exists(dist_dir) or not os.path.exists(os.path.join(dist_dir, "index.html")):
        print("\n[!] Compilando frontend React com Vite...")
        try:
            subprocess.run("npm run build", cwd=os.path.join(base_dir, "frontend"), shell=True, check=True)
            print("[✓] Build do frontend concluído com sucesso!")
        except Exception as e:
            print(f"[!] Aviso: erro ao compilar frontend: {e}")

    # 2. Configura sys.path para o backend
    backend_dir = os.path.join(base_dir, "backend")
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)

    # 3. Resolução Dinâmica de Porta (Evita [Errno 10048])
    port = find_available_port(8000)
    if port != 8000:
        print(f"\n[!] A porta 8000 estava em uso por outro processo.")
        print(f"[✓] Alternando automaticamente para a porta livre: {port}")
    else:
        print(f"\n[✓] Porta 8000 disponível.")

    url = f"http://localhost:{port}"

    # 4. Abertura Automática do Navegador em Thread Separada
    def open_browser():
        time.sleep(1.2)
        print(f"[✓] Abrindo simulador no navegador: {url}")
        try:
            webbrowser.open(url)
        except Exception:
            pass

    t = threading.Thread(target=open_browser)
    t.daemon = True
    t.start()

    # 5. Inicia o Servidor Uvicorn
    import uvicorn
    print(f"\n🚀 Servidor Quantitativo ativo em {url}")
    print("   Pressione Ctrl+C para encerrar o simulador.\n")

    try:
        uvicorn.run(
            "main:app",
            app_dir=backend_dir,
            host="127.0.0.1",
            port=port,
            reload=False,
            log_level="info"
        )
    except KeyboardInterrupt:
        print("\n[✓] Servidor encerrado pelo utilizador.")
    except Exception as e:
        print(f"\n[!] Erro no servidor: {e}")

if __name__ == "__main__":
    main()
