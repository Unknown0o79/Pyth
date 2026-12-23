# SETUP — Python версия

## Что нужно
- Python 3.10 или новее
- VS Code

## Запуск

В терминале VS Code:

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Откройте `http://127.0.0.1:5000/`.

Если PowerShell запрещает активацию окружения, можно выполнить:

```powershell
venv\Scripts\python.exe -m pip install -r requirements.txt
venv\Scripts\python.exe app.py
```

Тестовые логины:
- `admin` — Администратор
- `manager1` — Менеджер
- `client01` — Клиент
