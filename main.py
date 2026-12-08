import datetime
import json
import os
import sys
import tempfile
import threading
import webview


DATA_LIST_KEYS = ('ff_tasks', 'ff_daily_tasks', 'ff_completed_tasks', 'ff_past_events')


def get_resource_path(filename):
    base_path = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base_path, filename)


def get_storage_path():
    if getattr(sys, 'frozen', False):
        app_dir = os.path.dirname(sys.executable)
    else:
        app_dir = os.path.dirname(os.path.abspath(__file__))

    storage_dir = os.path.join(app_dir, 'To-do_List_Data')
    os.makedirs(storage_dir, exist_ok=True)
    return storage_dir


def get_webview_storage_path():
    local_app_data = os.environ.get('LOCALAPPDATA') or tempfile.gettempdir()
    webview_dir = os.path.join(local_app_data, 'To-do_List_WebView')
    os.makedirs(webview_dir, exist_ok=True)
    return webview_dir


def count_real_items(data_dict):
    if not isinstance(data_dict, dict):
        return 0
    total = 0
    for key in DATA_LIST_KEYS:
        raw = data_dict.get(key)
        if isinstance(raw, str):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    total += len(parsed)
            except Exception:
                pass
        elif isinstance(raw, list):
            total += len(raw)
    return total


class GitHubBackupManager:
    def __init__(self, storage_dir, data_file):
        self.data_file = data_file
        self.config_file = os.path.join(storage_dir, 'backup_config.json')
        self._debounce_timer = None
        self._lock = threading.Lock()
        self._dirty = False
        self._ensure_config_template()

    def _ensure_config_template(self):
        if not os.path.exists(self.config_file):
            template = {
                'enabled': False,
                'github_owner': 'YOUR_GITHUB_USERNAME',
                'github_repo': 'YOUR_BACKUP_REPO',
                'github_token': 'PASTE_YOUR_GITHUB_TOKEN_HERE',
                'remote_path': 'todo_data.json'
            }
            try:
                with open(self.config_file, 'w', encoding='utf-8') as f:
                    json.dump(template, f, ensure_ascii=False, indent=2)
            except Exception:
                pass

    def _load_config(self):
        if not os.path.exists(self.config_file):
            return None
        try:
            with open(self.config_file, 'r', encoding='utf-8') as f:
                cfg = json.load(f)
            if not cfg.get('enabled'):
                return None
            token = (cfg.get('github_token') or '').strip()
            if not token or token == 'PASTE_YOUR_GITHUB_TOKEN_HERE':
                return None
            return cfg
        except Exception:
            return None

    def schedule_backup(self, delay_sec=20):
        self._dirty = True
        if self._debounce_timer is not None:
            self._debounce_timer.cancel()
        self._debounce_timer = threading.Timer(delay_sec, self.backup_async)
        self._debounce_timer.daemon = True
        self._debounce_timer.start()

    def cancel_pending_backup(self):
        if self._debounce_timer is not None:
            self._debounce_timer.cancel()
            self._debounce_timer = None

    def backup_async(self):
        if not self._dirty:
            return
        t = threading.Thread(target=self.backup_now, daemon=True)
        t.start()

    def backup_now(self, force=False, wait_lock=False):
        if not force and not self._dirty:
            return False

        # Kiểm tra cấu hình trước khi khóa luồng hoặc nạp thư viện mạng/SSL
        cfg = self._load_config()
        if not cfg or not os.path.exists(self.data_file):
            self._dirty = False
            return False

        acquired = (
            self._lock.acquire(timeout=2.5)
            if wait_lock
            else self._lock.acquire(blocking=False)
        )
        if not acquired:
            return False

        try:
            # Nạp muộn các module mạng/SSL để không làm chậm lúc mở ứng dụng
            import base64
            import urllib.error
            import urllib.request

            with open(self.data_file, 'r', encoding='utf-8') as f:
                local_text = f.read()

            local_obj = json.loads(local_text)
            if count_real_items(local_obj) == 0:
                self._dirty = False
                return False

            owner = cfg['github_owner'].strip()
            repo = cfg['github_repo'].strip()
            remote_path = cfg.get('remote_path', 'todo_data.json').strip()
            token = cfg['github_token'].strip()

            api_url = f'https://api.github.com/repos/{owner}/{repo}/contents/{remote_path}'
            headers = {
                'Authorization': f'Bearer {token}',
                'Accept': 'application/vnd.github+json',
                'User-Agent': 'ToDoList-Desktop-Backup'
            }

            sha = None
            try:
                req = urllib.request.Request(api_url, headers=headers, method='GET')
                with urllib.request.urlopen(req, timeout=2.0) as resp:
                    remote_info = json.loads(resp.read().decode('utf-8'))
                    sha = remote_info.get('sha')
                    remote_b64 = (remote_info.get('content') or '').replace('\n', '')
                    if remote_b64:
                        remote_text = base64.b64decode(remote_b64).decode('utf-8', errors='ignore')
                        if remote_text == local_text:
                            self._dirty = False
                            return True
            except urllib.error.HTTPError as e:
                if e.code != 404:
                    return False
            except Exception:
                return False

            now_str = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            payload = {
                'message': f'backup: {now_str}',
                'content': base64.b64encode(local_text.encode('utf-8')).decode('ascii')
            }
            if sha:
                payload['sha'] = sha

            put_headers = {**headers, 'Content-Type': 'application/json'}
            put_req = urllib.request.Request(
                api_url,
                data=json.dumps(payload).encode('utf-8'),
                headers=put_headers,
                method='PUT'
            )
            with urllib.request.urlopen(put_req, timeout=3.0):
                self._dirty = False
                return True
        except Exception:
            return False
        finally:
            self._lock.release()


class Api:
    def __init__(self, storage_dir):
        self._data_file = os.path.join(storage_dir, 'todo_data.json')
        self._backup_dir = os.path.join(storage_dir, 'backups')
        os.makedirs(self._backup_dir, exist_ok=True)
        self._backup_mgr = GitHubBackupManager(storage_dir, self._data_file)
        self._cached_data = None

    def _read_current_file(self):
        if self._cached_data is not None:
            return self._cached_data
        if not os.path.exists(self._data_file):
            return {}
        try:
            with open(self._data_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
            if isinstance(data, dict):
                self._cached_data = data
                return data
            return {}
        except Exception:
            return {}

    def _rotate_local_backup(self):
        if not os.path.exists(self._data_file) or os.path.getsize(self._data_file) < 40:
            return
        try:
            stamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S_%f')
            bak_path = os.path.join(self._backup_dir, f'todo_data_{stamp}.json')
            with open(self._data_file, 'rb') as src, open(bak_path, 'wb') as dst:
                dst.write(src.read())

            backups = sorted(
                os.path.join(self._backup_dir, fn)
                for fn in os.listdir(self._backup_dir)
                if fn.startswith('todo_data_') and fn.endswith('.json')
            )
            for old_file in backups[:-20]:
                os.remove(old_file)
        except Exception:
            pass

    def load_data(self):
        current = self._read_current_file()
        if len(current) > 0:
            return current

        try:
            backups = sorted(
                (
                    os.path.join(self._backup_dir, fn)
                    for fn in os.listdir(self._backup_dir)
                    if fn.startswith('todo_data_') and fn.endswith('.json')
                ),
                reverse=True
            )
            for bak in backups:
                with open(bak, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                if isinstance(data, dict) and len(data) > 0:
                    self._cached_data = data
                    return data
        except Exception:
            pass

        return {}

    def save_data(self, data_dict):
        if not isinstance(data_dict, dict) or len(data_dict) == 0:
            return False

        try:
            existing = self._read_current_file()
            if existing == data_dict:
                return True

            if count_real_items(existing) > 1 and count_real_items(data_dict) == 0:
                return False

            self._rotate_local_backup()

            tmp_file = f'{self._data_file}.tmp'
            with open(tmp_file, 'w', encoding='utf-8') as f:
                json.dump(data_dict, f, ensure_ascii=False, indent=2)
            os.replace(tmp_file, self._data_file)
            self._cached_data = dict(data_dict)

            self._backup_mgr.schedule_backup(delay_sec=20)
            return True
        except Exception:
            return False

    def flush_on_exit(self):
        self._backup_mgr.cancel_pending_backup()
        if self._backup_mgr._dirty:
            self._backup_mgr.backup_now(wait_lock=True)


if __name__ == '__main__':
    storage_dir = get_storage_path()
    webview_storage_dir = get_webview_storage_path()
    api = Api(storage_dir)
    html_file = get_resource_path('index.html')

    window = webview.create_window(
        title='To-do List',
        url=html_file,
        js_api=api,
        width=920,
        height=720,
        min_size=(600, 500)
    )

    # Tách thư mục cache EBWebView ra %LOCALAPPDATA%\To-do_List_WebView để không khóa thư mục dữ liệu JSON
    webview.start(private_mode=False, storage_path=webview_storage_dir)

    api.flush_on_exit()
