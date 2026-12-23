from flask import Flask, render_template, request, jsonify, session
from pathlib import Path
import json
from datetime import date

BASE = Path(__file__).resolve().parent
app = Flask(__name__)
app.secret_key = "kanzelariya-demo-secret"

with open(BASE / "data.json", encoding="utf-8") as f:
    DATA = json.load(f)

orders = list(DATA.get("ordersRows", []))

def fio(u):
    return " ".join(str(u.get(k, "")).strip() for k in ("Фамилия", "Имя", "Отчество") if u.get(k))

def current_user():
    login = session.get("login")
    if not login:
        return None
    return next((u for u in DATA["users"] if u.get("Логин") == login), None)

@app.get("/")
def index():
    return render_template("index.html")

@app.get("/api/state")
def state():
    u = current_user()
    return jsonify({
        "user": u,
        "products": DATA["products"],
        "stock": DATA["stock"],
        "users": DATA["users"],
        "orders": orders,
        "analytics": {
            "models": DATA.get("models", []),
            "sessions": DATA.get("sessions", []),
            "analyticsOrders": DATA.get("analyticsOrders", []),
            "orderItems": DATA.get("orderItems", [])
        }
    })

@app.post("/api/login")
def login():
    login_value = str(request.json.get("login", "")).strip()
    u = next((x for x in DATA["users"] if x.get("Логин") == login_value), None)
    if not u:
        return jsonify({"ok": False, "error": "Пользователь с таким логином не найден"}), 400
    session["login"] = login_value
    return jsonify({"ok": True, "user": u})

@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})

@app.post("/api/orders")
def create_order():
    global orders
    u = current_user()
    if not u:
        return jsonify({"ok": False, "error": "Для оформления войдите в систему"}), 401
    items = request.json.get("items", [])
    if not items:
        return jsonify({"ok": False, "error": "Корзина пуста"}), 400

    max_no = max([int(r.get("Номер заказа", 0)) for r in orders] or [0])
    number = max_no + 1
    today = date.today().isoformat()
    rows = []
    for item in items:
        rows.append({
            "Номер заказа": number,
            "Дата заказа": today,
            "ФИО": fio(u),
            "Категория": item["category"],
            "Наименование товара": item["name"],
            "Производство": item["maker"],
            "Вариант исполнения": item["variant"],
            "Количество": int(item["qty"]),
            "Цена за единицу": float(item["price"])
        })
    orders.extend(rows)
    return jsonify({"ok": True, "number": number, "orders": orders})

@app.delete("/api/orders/<int:number>")
def delete_order(number):
    u = current_user()
    if not u or u.get("Роль") not in ("Менеджер", "Администратор"):
        return jsonify({"ok": False, "error": "Недостаточно прав"}), 403
    global orders
    orders = [r for r in orders if int(r.get("Номер заказа", 0)) != number]
    return jsonify({"ok": True, "orders": orders})

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
