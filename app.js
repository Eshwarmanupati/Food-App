/* Shared app.js for multi-page site (Singleton / Factory / Builder / Prototype) */

/* ---------- Singleton ---------- */
const AppConfig = (function(){
  let instance;
  function init(){ return { appName:'FoodExpress', version:'1.0', currency:'INR' }; }
  return { getInstance(){ if(!instance) instance = init(); return instance; } };
})();

/* ---------- Factory ---------- */
function FoodItem(name, price, veg=true){
  return { id:'f_' + Math.random().toString(36).slice(2,6), name, price, veg };
}

/* ---------- Abstract Factories ---------- */
function ItalianFactory(){ return { menu:[
  FoodItem('Margherita Pizza',250),
  FoodItem('Pasta Alfredo',220),
  FoodItem('Chicken Lasagna',300,false)
]}; }
function IndianFactory(){ return { menu:[
  FoodItem('Paneer Butter Masala',180),
  FoodItem('Chicken Biryani',220,false),
  FoodItem('Masala Dosa',120)
]}; }
function FastFoodFactory(){ return { menu:[
  FoodItem('Veg Burger',90),
  FoodItem('Fries',60),
  FoodItem('Chicken Nuggets',140,false)
]}; }

function getFactory(cuisine){
  switch(cuisine){ case 'italian': return ItalianFactory(); case 'indian': return IndianFactory(); default: return FastFoodFactory(); }
}

/* ---------- Builder ---------- */
function OrderBuilder(){
  const order = { id:null, customer:'', items:[], notes:'', total:0, createdAt:null };
  return {
    setCustomer(n){ order.customer = n; return this; },
    setNotes(n){ order.notes = n; return this; },
    addItem(it, qty=1){ order.items.push(Object.assign({}, it, { qty })); order.total += it.price * qty; return this; },
    build(){ order.id = 'o_' + Math.random().toString(36).slice(2,6); order.createdAt = new Date().toISOString(); return order; }
  };
}

/* ---------- Prototype ---------- */
function cloneOrder(original){
  const copy = JSON.parse(JSON.stringify(original));
  copy.id = 'o_' + Math.random().toString(36).slice(2,6);
  copy.createdAt = new Date().toISOString();
  return copy;
}

/* ---------- Persistence ---------- */
const STORAGE_KEY = 'fe_orders_v1';
function loadOrders(){ try{ return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch(e){ return []; } }
function saveOrders(list){ localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }

/* ---------- Shared state ---------- */
let orders = loadOrders();
let currentMenu = getFactory('italian').menu;
let stagedItems = [];

/* ---------- Utility UI helpers ---------- */
function flash(msg){
  const d = document.createElement('div'); d.className = 'flash'; d.textContent = msg;
  document.body.appendChild(d); setTimeout(()=> d.remove(), 1400);
}

/* ---------- Page-specific initialization ---------- */
function initMenuPage(){
  const menuEl = document.getElementById('menu');
  const cuisineEl = document.getElementById('cuisine');
  const customerEl = document.getElementById('customer');
  const notesEl = document.getElementById('notes');
  const stagedList = document.getElementById('stagedList');

  function renderStaged(){
    if(!stagedItems.length) stagedList.textContent = 'No items picked.';
    else stagedList.innerHTML = stagedItems.map(i => `<div>${i.name} — ₹${i.price}</div>`).join('');
  }

  function renderMenu(){
    menuEl.innerHTML = '';
    currentMenu.forEach(it => {
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `<div style="display:flex;justify-content:space-between"><strong>${it.name}</strong><div class="price">₹${it.price}</div></div>
                        <div class="small">${it.veg ? 'Veg' : 'Non-veg'}</div>
                        <div style="display:flex;gap:8px;margin-top:auto">
                          <button class="addBtn">Add</button>
                          <button class="pickBtn ghost">Pick</button>
                        </div>`;
      card.querySelector('.addBtn').onclick = () => {
        const customer = (customerEl.value && customerEl.value.trim()) ? customerEl.value.trim() : 'Guest';
        const notes = notesEl.value || 'Quick add';
        const o = new OrderBuilder().setCustomer(customer).setNotes(notes).addItem(it,1).build();
        orders.unshift(o); saveOrders(orders); flash(`${it.name} ordered for ${customer}`);
      };
      card.querySelector('.pickBtn').onclick = () => {
        stagedItems.push(it); renderStaged(); flash(`${it.name} picked`);
      };
      menuEl.appendChild(card);
    });
  }

  document.getElementById('create-order').onclick = () => {
    if(stagedItems.length === 0){ flash('No items picked'); return; }
    const customer = (customerEl.value && customerEl.value.trim()) ? customerEl.value.trim() : 'Guest';
    const notes = notesEl.value || '';
    const b = new OrderBuilder().setCustomer(customer).setNotes(notes);
    stagedItems.forEach(i => b.addItem(i,1));
    const o = b.build(); orders.unshift(o); saveOrders(orders); stagedItems = []; renderStaged(); flash('Order created from picks');
  };

  document.getElementById('add-random').onclick = () => {
    const it = currentMenu[Math.floor(Math.random()*currentMenu.length)];
    const o = new OrderBuilder().setCustomer(customerEl.value||'Guest').setNotes(notesEl.value||'Random add').addItem(it,1).build();
    orders.unshift(o); saveOrders(orders); flash(`${it.name} added`);
  };

  cuisineEl.onchange = () => { currentMenu = getFactory(cuisineEl.value).menu; stagedItems = []; renderMenu(); renderStaged(); };
  renderMenu(); renderStaged();
}

function initOrdersPage(){
  const ordersList = document.getElementById('ordersList');
  function render(){
    ordersList.innerHTML = '';
    if(!orders.length){ ordersList.innerHTML = '<div class="small muted">No orders yet.</div>'; return; }
    orders.forEach(o => {
      const div = document.createElement('div'); div.className = 'order';
      const itemsText = o.items.map(it=> `${it.name} x${it.qty || 1}`).join(', ');
      const total = o.total || o.items.reduce((s,i)=> s + (i.price*(i.qty||1)), 0);
      div.innerHTML = `<div class="meta"><div><strong>${o.customer}</strong><div class="small">${new Date(o.createdAt).toLocaleString()}</div></div><div style="text-align:right"><div class="small">Total</div><div style="font-weight:700">₹${total}</div></div></div>
                       <div class="items">${itemsText}</div>
                       <div class="small">Notes: ${o.notes || '-'}</div>
                       <div style="display:flex;gap:8px;margin-top:8px"><button class="cloneBtn">Clone</button><button class="removeBtn ghost">Remove</button></div>`;
      div.querySelector('.cloneBtn').onclick = () => { const c = cloneOrder(o); c.customer += ' (reorder)'; orders.unshift(c); saveOrders(orders); render(); flash('Order cloned'); };
      div.querySelector('.removeBtn').onclick = () => { if(!confirm('Remove order?')) return; orders = orders.filter(x=> x.id !== o.id); saveOrders(orders); render(); flash('Order removed'); };
      ordersList.appendChild(div);
    });
  }
  render();
}

/* ---------- Auto-init based on page content ---------- */
document.addEventListener('DOMContentLoaded', () => {
  // If menu elements exist -> init menu page
  if(document.getElementById('menu')) initMenuPage();
  // If ordersList exists -> init orders page
  if(document.getElementById('ordersList')) initOrdersPage();
});

