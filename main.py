import os
import sys
import webview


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


if __name__ == '__main__':
    html_file = get_resource_path('index.html')
    webview.create_window(
        title='To-do List',
        url=html_file,
        width=920,
        height=720,
        min_size=(600, 500)
    )
    webview.start(private_mode=False, storage_path=get_storage_path())