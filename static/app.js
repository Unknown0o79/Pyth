const R="/static/resources/";
let S={products:[],stock:[],users:[],orders:[],analytics:{},user:null};
let cart=[], page="catalog", query="", category="Все категории", sort="asc";

const money=n=>new Intl.NumberFormat("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n))+" ₽";
const fio=u=>[u?.Фамилия,u?.Имя,u?.Отчество].filter(Boolean).join(" ");
const roleName=r=>r||"Клиент";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function api(url, opts={}){const r=await fetch(url,{headers:{"Content-Type":"application/json"},...opts});const d=await r.json();if(!r.ok)throw Error(d.error||"Ошибка");return d}
async function boot(){S=await api("/api/state"); renderAccount(); showPage("catalog")}
function notify(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.remove("hidden");setTimeout(()=>t.classList.add("hidden"),2200)}
function renderAccount(){
 const a=document.getElementById("accountArea");
 if(S.user)a.innerHTML=`<div class="user-chip"><span>${esc(fio(S.user))}</span><small>${esc(roleName(S.user["Роль"]))}</small><button onclick="logout()">↪</button></div>`;
 else a.innerHTML=`<button class="login-btn" onclick="openLogin()">Войти</button>`;
 const can=S.user&&["Менеджер","Администратор"].includes(S.user["Роль"]);
 document.getElementById("nav-orders").style.display=S.user?"flex":"none";
 document.getElementById("nav-analytics").style.display=can?"flex":"none";
 document.getElementById("nav-users").style.display=can?"flex":"none";
 updateCart();
}
function updateCart(){document.getElementById("cartCount").textContent=cart.length;document.getElementById("sideCartCount").textContent=cart.length}
function showPage(p){
 page=p;
 ["catalog","cart","orders","analytics","users"].forEach(x=>document.getElementById("nav-"+x)?.classList.toggle("active",x===p));
 if(p==="catalog")renderCatalog(); if(p==="cart")renderCart(); if(p==="orders")renderOrders(); if(p==="analytics")renderAnalytics(); if(p==="users")renderUsers();
}
function prepared(){
 const cats=["Все категории",...new Set(S.products.map(p=>p["Категория"]))];
 return S.products.map(p=>{
   const variants=S.stock.filter(s=>s["Наименование товара"]===p["Наименование товара"]&&s["Производство"]===p["Производство"]);
   const total=variants.reduce((a,v)=>a+Number(v["Количество доступное для заказа"]),0);
   const min=Math.min(...variants.map(v=>Number(v["Цена варианта"])));
   return {...p,variants,total,min};
 }).filter(p=>(category==="Все категории"||p["Категория"]===category)&&p["Наименование товара"].toLowerCase().includes(query.toLowerCase()))
 .sort((a,b)=>sort==="asc"?a.min-b.min:b.min-a.min);
}
function img(p){return p["Изображение"]?R+"Images/"+encodeURIComponent(p["Изображение"]):R+"picture.png"}
function renderCatalog(){
 const products=prepared(), cats=["Все категории",...new Set(S.products.map(p=>p["Категория"]))];
 document.getElementById("content").innerHTML=`
 <div class="page-head"><div><h1>Каталог</h1><p>31 модель · варианты, цены и остатки из исходных ресурсов</p></div><div class="stats"><b>${products.length}</b><span>моделей</span></div></div>
 <div class="filters"><div class="search">⌕<input id="q" value="${esc(query)}" placeholder="Поиск по наименованию..."></div>
 <select id="cat">${cats.map(x=>`<option ${x===category?"selected":""}>${esc(x)}</option>`).join("")}</select>
 <select id="sort"><option value="asc" ${sort==="asc"?"selected":""}>Цена: по возрастанию</option><option value="desc" ${sort==="desc"?"selected":""}>Цена: по убыванию</option></select></div>
 <div class="grid">${products.map(card).join("")}</div>`;
 document.getElementById("q").oninput=e=>{query=e.target.value;renderCatalog()};
 document.getElementById("cat").onchange=e=>{category=e.target.value;renderCatalog()};
 document.getElementById("sort").onchange=e=>{sort=e.target.value;renderCatalog()};
}
function card(p){
 const low=p.total<=3,v=p.variants[0]||{};
 return `<article class="card ${low?"low":""}" onclick='openProduct(${JSON.stringify(p).replace(/'/g,"&#39;")})'>
 <div class="pic"><img src="${img(p)}">${low?'<label>Мало на складе</label>':""}</div>
 <div class="card-body"><div class="muted">${esc(p["Категория"])} · ${esc(p["Подкатегория"])}</div><h3>${esc(p["Наименование товара"])}</h3><div class="maker">${esc(p["Производство"])}</div><p>${esc(p["Описание"])}</p>
 <div class="variant-row"><select onclick="event.stopPropagation()" onchange="this.closest('.card').dataset.vi=this.value">${p.variants.map((x,i)=>`<option value="${i}">${esc(x["Вариант исполнения"])}</option>`).join("")}</select><span>${Number(v["Количество доступное для заказа"])>0?v["Количество доступное для заказа"]+" шт.":"Недоступно"}</span></div>
 <div class="card-bottom"><b>от ${money(p.min)}</b><button ${Number(v["Количество доступное для заказа"])<=0?"disabled":""} onclick="event.stopPropagation();addItem(this)">＋ В корзину</button></div></div></article>`;
}
function addItem(btn){
 const p=prepared().find(x=>x["Наименование товара"]===btn.closest(".card").querySelector("h3").textContent);
 const i=Number(btn.closest(".card").dataset.vi||0),v=p.variants[i];
 const key=p["Наименование товара"]+"|"+p["Производство"]+"|"+v["Вариант исполнения"];
 const old=cart.find(x=>x.key===key);
 if(old)old.qty=Math.min(old.qty+1,Number(v["Количество доступное для заказа"]));else cart.push({key,p,v,qty:1});
 updateCart();notify("Позиция добавлена в корзину");
}
function openProduct(p){
 const v=p.variants[0]||{};
 document.getElementById("modalRoot").innerHTML=`<div class="overlay" onclick="closeModal()"><div class="modal product-modal" onclick="event.stopPropagation()"><button class="close" onclick="closeModal()">×</button><div class="modal-img"><img src="${img(p)}"></div><div><div class="muted">${esc(p["Категория"])} · ${esc(p["Подкатегория"])}</div><h2>${esc(p["Наименование товара"])}</h2><p>${esc(p["Описание"])}</p><p><b>Состав:</b> ${esc(p["Состав"])}</p><p><b>Производство:</b> ${esc(p["Производство"])}</p><select id="pv">${p.variants.map((x,i)=>`<option value="${i}">${esc(x["Вариант исполнения"])}</option>`).join("")}</select><div class="detail-price" id="detailPrice">${money(v["Цена варианта"])} <span>${v["Количество доступное для заказа"]} шт.</span></div><button class="primary wide" onclick="modalAdd()">Добавить в корзину</button></div></div></div>`;
 window.modalProduct=p;
 document.getElementById("pv").onchange=e=>{const x=p.variants[+e.target.value];document.getElementById("detailPrice").innerHTML=`${money(x["Цена варианта"])} <span>${x["Количество доступное для заказа"]} шт.</span>`};
}
function modalAdd(){const p=window.modalProduct,v=p.variants[+document.getElementById("pv").value];const key=p["Наименование товара"]+"|"+p["Производство"]+"|"+v["Вариант исполнения"];const old=cart.find(x=>x.key===key);if(old)old.qty=Math.min(old.qty+1,+v["Количество доступное для заказа"]);else cart.push({key,p,v,qty:1});updateCart();closeModal();notify("Позиция добавлена в корзину")}
function closeModal(){document.getElementById("modalRoot").innerHTML=""}
function renderCart(){
 const total=cart.reduce((s,i)=>s+i.qty*Number(i.v["Цена варианта"]),0);
 document.getElementById("content").innerHTML=`<div class="page-head"><div><h1>Корзина</h1><p>${cart.length?`Позиций: ${cart.length}`:"Корзина пока пуста"}</p></div></div>
 ${!cart.length?'<div class="empty"><h3>Здесь пока ничего нет</h3><p>Добавьте товары из каталога.</p></div>':`<div class="cart-wrap"><div>${cart.map((i,n)=>`<div class="cart-item"><img src="${img(i.p)}"><div class="cart-info"><b>${esc(i.p["Наименование товара"])}</b><span>${esc(i.p["Производство"])} · ${esc(i.v["Вариант исполнения"])}</span><small>${money(i.v["Цена варианта"])} / шт.</small></div><div class="qty"><button onclick="changeQty(${n},-1)">−</button><b>${i.qty}</b><button onclick="changeQty(${n},1)">＋</button></div><strong>${money(i.qty*Number(i.v["Цена варианта"]))}</strong><button class="danger-icon" onclick="removeCart(${n})">🗑</button></div>`).join("")}</div><aside class="summary"><h3>Итого</h3><div><span>Товары</span><b>${money(total)}</b></div><div><span>Доставка</span><b>0,00 ₽</b></div><hr><div class="sum"><span>К оплате</span><b>${money(total)}</b></div><button class="primary wide" onclick="checkout()">Оформить заказ</button></aside></div>`}`;
}
function changeQty(i,d){const x=cart[i];x.qty=Math.max(1,Math.min(Number(x.v["Количество доступное для заказа"]),x.qty+d));renderCart();updateCart()}
function removeCart(i){cart.splice(i,1);renderCart();updateCart()}
async function checkout(){
 if(!S.user){openLogin();notify("Для оформления войдите в систему");return}
 const items=cart.map(i=>({category:i.p["Категория"],name:i.p["Наименование товара"],maker:i.p["Производство"],variant:i.v["Вариант исполнения"],qty:i.qty,price:Number(i.v["Цена варианта"])}));
 try{const d=await api("/api/orders",{method:"POST",body:JSON.stringify({items})});S.orders=d.orders;cart=[];updateCart();showPage("orders");notify("Заказ №"+d.number+" оформлен")}catch(e){notify(e.message)}
}
function groupOrders(){
 const groups={};S.orders.forEach(r=>(groups[r["Номер заказа"]]??=[]).push(r));return Object.values(groups);
}
function renderOrders(){
 if(!S.user){document.getElementById("content").innerHTML='<div class="empty"><h3>Войдите, чтобы просматривать заказы</h3></div>';return}
 const can=["Менеджер","Администратор"].includes(S.user["Роль"]);
 const list=groupOrders().filter(o=>can||o[0]["ФИО"]===fio(S.user)).sort((a,b)=>+b[0]["Номер заказа"]-+a[0]["Номер заказа"]);
 document.getElementById("content").innerHTML=`<div class="page-head"><div><h1>Заказы</h1><p>${can?"Общий список заказов":"Ваши заказы"}</p></div></div><div class="order-list">${list.map(o=>{const n=o[0]["Номер заказа"],tot=o.reduce((s,r)=>s+Number(r["Количество"])*Number(r["Цена за единицу"]),0);return `<div class="order-card"><div class="order-main" onclick="this.parentNode.classList.toggle('open')"><div class="order-id">№${n}<span>${o[0]["Дата заказа"]}</span></div><div><b>${esc(o[0]["ФИО"])}</b><small>${o.length} поз. · ${money(tot)}</small></div><span>⌄</span></div><div class="order-detail"><table><thead><tr><th>Товар</th><th>Вариант</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${o.map(r=>`<tr><td>${esc(r["Наименование товара"])}</td><td>${esc(r["Вариант исполнения"])}</td><td>${r["Количество"]}</td><td>${money(r["Цена за единицу"])}</td><td>${money(Number(r["Количество"])*Number(r["Цена за единицу"]))}</td></tr>`).join("")}</tbody></table>${can?`<div class="order-actions"><button class="danger" onclick="deleteOrder(${n})">Удалить заказ</button></div>`:""}</div></div>`}).join("")}</div>`;
}
async function deleteOrder(n){if(!confirm("Удалить заказ №"+n+"?"))return;try{const d=await api("/api/orders/"+n,{method:"DELETE"});S.orders=d.orders;renderOrders();notify("Заказ удалён")}catch(e){notify(e.message)}}
function renderUsers(){document.getElementById("content").innerHTML=`<div class="page-head"><div><h1>Пользователи</h1><p>20 пользователей из исходного набора</p></div></div><div class="table-card"><table><thead><tr><th>Логин</th><th>ФИО</th><th>Роль</th></tr></thead><tbody>${S.users.map(u=>`<tr><td><b>${esc(u["Логин"])}</b></td><td>${esc(fio(u))}</td><td><span class="role">${esc(roleName(u["Роль"]))}</span></td></tr>`).join("")}</tbody></table></div>`}
function renderAnalytics(){
 const A=S.analytics, completed=A.analyticsOrders.filter(o=>o.status==="completed");
 const revenue=completed.reduce((sum,o)=>sum+A.orderItems.filter(i=>i.order_id===o.order_id).reduce((s,i)=>s+Number(i.quantity)*Number(i.unit_price)*(1-Number(o.discount_percent||0)/100),0),0);
 const devices={};A.sessions.forEach(s=>devices[s.device_type]=(devices[s.device_type]||0)+1);
 const cats={};A.orderItems.forEach(i=>{const m=A.models.find(x=>x.model_id===i.model_id);if(m)cats[m.category]=(cats[m.category]||0)+Number(i.quantity)});
 document.getElementById("content").innerHTML=`<div class="page-head"><div><h1>Аналитика</h1><p>Исторический набор: 01.01–31.03.2026 · только completed</p></div></div><div class="metrics"><div class="metric"><span>Сессии</span><b>${A.sessions.length}</b></div><div class="metric"><span>Заказы</span><b>${completed.length}</b></div><div class="metric"><span>Выручка</span><b>${money(revenue)}</b></div><div class="metric"><span>Модели</span><b>${A.models.length}</b></div></div><div class="analytics-grid">${barPanel("Устройства",devices)}${barPanel("Продажи по категориям",cats)}</div>`;
}
function barPanel(title,obj){const max=Math.max(...Object.values(obj),1);return `<section class="panel"><h3>${title}</h3>${Object.entries(obj).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="barrow"><span>${esc(k)}</span><div><i style="width:${v/max*100}%"></i></div><b>${v}</b></div>`).join("")}</section>`}
function openLogin(){document.getElementById("modalRoot").innerHTML=`<div class="overlay" onclick="closeModal()"><div class="modal login" onclick="event.stopPropagation()"><button class="close" onclick="closeModal()">×</button><img src="${R}Канцелярия.png"><h2>Вход в систему</h2><p>Введите логин из Users_import.xlsx</p><input id="loginInput" autofocus placeholder="Например, client01"><div id="loginErr"></div><button class="primary wide" onclick="doLogin()">Войти</button><div class="hint">Тестовые входы: <b>admin</b>, <b>manager1</b>, <b>client01</b></div></div></div>`}
async function doLogin(){try{const d=await api("/api/login",{method:"POST",body:JSON.stringify({login:document.getElementById("loginInput").value})});S.user=d.user;closeModal();renderAccount();showPage(page);notify("Добро пожаловать, "+d.user["Имя"]+"!")}catch(e){document.getElementById("loginErr").innerHTML=`<div class="error">${esc(e.message)}</div>`}}
async function logout(){await api("/api/logout",{method:"POST"});S.user=null;renderAccount();showPage("catalog");notify("Вы вышли из аккаунта")}
boot();
