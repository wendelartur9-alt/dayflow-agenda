const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const STORAGE_KEY = "dayflow_tasks_v1";
const THEME_KEY = "dayflow_theme_v1";

let tasks = loadTasks();
let currentView = "today";
let selectedDate = dateKey(new Date());
let calendarDate = new Date();
let activeCategory = null;
let toastTimer;

function dateKey(date){const d=new Date(date);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function loadTasks(){try{const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(data)?data:[]}catch{return []}}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(tasks));}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function friendlyDate(value, options={day:"2-digit",month:"short"}){if(!value)return "";return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR",options);}
function showToast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400);}
function openModal(task=null){
  $("#taskForm").reset();$("#taskId").value=task?.id||"";$("#taskTitle").value=task?.title||"";
  $("#taskDate").value=task?.date||selectedDate||dateKey(new Date());$("#taskTime").value=task?.time||"";
  $("#taskCategory").value=task?.category||"Estudos";$("#taskPriority").value=task?.priority||"Média";
  $("#taskDescription").value=task?.description||"";
  $("#modalTitle").textContent=task?"Editar compromisso":"Adicionar compromisso";
  $("#saveTaskButton").innerHTML=task?"Salvar alterações <span>→</span>":"Salvar compromisso <span>→</span>";
  $("#taskModal").classList.add("open");$("#taskModal").setAttribute("aria-hidden","false");
  setTimeout(()=>$("#taskTitle").focus(),80);
}
function closeModal(){$("#taskModal").classList.remove("open");$("#taskModal").setAttribute("aria-hidden","true");}
function addOrUpdateTask(event){
  event.preventDefault();
  const title=$("#taskTitle").value.trim();if(!title){$("#taskTitle").focus();return;}
  const id=$("#taskId").value;
  const task={id:id||`${Date.now()}-${Math.random().toString(16).slice(2)}`,title,date:$("#taskDate").value,time:$("#taskTime").value,category:$("#taskCategory").value,priority:$("#taskPriority").value,description:$("#taskDescription").value.trim(),done:id?(tasks.find(t=>t.id===id)?.done||false):false,createdAt:id?(tasks.find(t=>t.id===id)?.createdAt||Date.now()):Date.now()};
  if(id){tasks=tasks.map(t=>t.id===id?task:t);showToast("Compromisso atualizado!");}
  else{tasks.push(task);selectedDate=task.date;calendarDate=new Date(`${task.date}T12:00:00`);showToast("Compromisso adicionado!");}
  persist();closeModal();render();
}
function getVisibleTasks(){
  const query=$("#searchInput").value.trim().toLowerCase(),status=$("#statusFilter").value,priority=$("#priorityFilter").value;
  return tasks.filter(t=>{
    let viewMatch=currentView==="all"||(currentView==="today"&&t.date===dateKey(new Date()))||(currentView==="upcoming"&&t.date>=dateKey(new Date())&&!t.done);
    if(activeCategory)viewMatch=viewMatch&&t.category===activeCategory;
    const searchMatch=!query||[t.title,t.description,t.category].join(" ").toLowerCase().includes(query);
    const statusMatch=status==="all"||(status==="done"?t.done:!t.done);
    const priorityMatch=priority==="all"||t.priority===priority;
    return viewMatch&&searchMatch&&statusMatch&&priorityMatch;
  }).sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a.time||"99:99").localeCompare(b.time||"99:99")||Number(a.done)-Number(b.done));
}
function bindTaskActions(item,task){
  item.querySelector(".task-check").addEventListener("change",()=>{task.done=!task.done;persist();render();showToast(task.done?"Tarefa concluída!":"Tarefa reaberta.");});
  item.querySelector(".edit-task").addEventListener("click",()=>openModal(task));
  item.querySelector(".delete-task").addEventListener("click",()=>{if(confirm(`Excluir "${task.title}"?`)){tasks=tasks.filter(t=>t.id!==task.id);persist();render();showToast("Compromisso excluído.");}});
}
function createTaskElement(task,showDate=true){
  const item=document.createElement("article");item.className=`task-item ${task.done?"is-done":""}`;
  const dateText=showDate?`<span class="tag">▦ ${friendlyDate(task.date)}</span>`:"";
  item.innerHTML=`<input class="task-check" type="checkbox" aria-label="Concluir ${escapeHTML(task.title)}" ${task.done?"checked":""}>
    <div class="task-main"><div class="task-title">${escapeHTML(task.title)}</div>${task.description?`<div class="task-description">${escapeHTML(task.description)}</div>`:""}
    <div class="task-meta">${dateText}<span class="tag">${escapeHTML(task.category)}</span><span class="priority ${escapeHTML(task.priority)}">● ${escapeHTML(task.priority)}</span></div></div>
    <span class="task-time">${task.time?`◷ ${escapeHTML(task.time)} `:""}</span>
    <div class="task-actions"><button class="edit-task" aria-label="Editar compromisso" title="Editar">✎</button><button class="delete-task" aria-label="Excluir compromisso" title="Excluir">×</button></div>`;
  bindTaskActions(item,task);return item;
}
function renderTasks(){
  const visible=getVisibleTasks(),list=$("#taskList");list.innerHTML="";
  $("#emptyState").style.display=visible.length?"none":"block";
  visible.forEach(task=>list.appendChild(createTaskElement(task,currentView!=="today")));
  $("#listSummary").textContent=`${visible.length} ${visible.length===1?"compromisso":"compromissos"}`;
}
function renderStats(){
  const today=dateKey(new Date()),todayTasks=tasks.filter(t=>t.date===today),done=todayTasks.filter(t=>t.done).length,pending=todayTasks.length-done,percent=todayTasks.length?Math.round(done/todayTasks.length*100):0;
  $("#statToday").textContent=todayTasks.length;$("#statDone").textContent=done;$("#statPending").textContent=pending;
  $("#progressPercent").textContent=`${percent}%`;$("#progressBar").style.width=`${percent}%`;
  $("#doneCaption").textContent=todayTasks.length?`${percent}% das tarefas de hoje`:"Nenhuma tarefa concluída ainda";
  $("#todayNavCount").textContent=pending;
}
function renderCalendar(){
  const year=calendarDate.getFullYear(),month=calendarDate.getMonth();
  $("#monthLabel").textContent=calendarDate.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  const first=new Date(year,month,1),start=new Date(year,month,1-first.getDay()),today=dateKey(new Date()),container=$("#calendarDays");container.innerHTML="";
  for(let i=0;i<42;i++){const day=new Date(start);day.setDate(start.getDate()+i);const key=dateKey(day),btn=document.createElement("button");btn.className="calendar-day";
    if(day.getMonth()!==month)btn.classList.add("muted");if(key===today)btn.classList.add("today");if(key===selectedDate)btn.classList.add("selected");if(tasks.some(t=>t.date===key))btn.classList.add("has-event");
    btn.textContent=day.getDate();btn.setAttribute("aria-label",friendlyDate(key,{weekday:"long",day:"numeric",month:"long"}));
    btn.addEventListener("click",()=>{selectedDate=key;currentView="date";activeCategory=null;render();});container.appendChild(btn);}
}
function updateNavigation(){
  $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===currentView));
  $$(".category-link").forEach(b=>b.classList.toggle("active",b.dataset.category===activeCategory));
  const titles={today:"Meu dia",upcoming:"Próximos compromissos",all:"Todos os compromissos",date:`Agenda de ${friendlyDate(selectedDate,{day:"numeric",month:"long"})}`};
  $("#breadcrumbTitle").textContent=activeCategory||titles[currentView]||"Meu dia";
  $("#tasksHeading").textContent=activeCategory?activeCategory:(currentView==="today"?"Agenda de hoje":currentView==="upcoming"?"Próximos compromissos":currentView==="date"?"Compromissos do dia":"Todos os compromissos");
  $("#pageTitle").textContent=currentView==="today"?"Seu dia, bem organizado.":currentView==="upcoming"?"O que vem por aí?":currentView==="date"?"Planeje esta data.":"Sua agenda completa.";
  $("#pageSubtitle").textContent=activeCategory?`Seus compromissos da categoria ${activeCategory}.`:currentView==="today"?"Veja o que está nos seus planos para hoje.":currentView==="upcoming"?"Confira seus próximos compromissos pendentes.":currentView==="date"?"Veja e organize os compromissos deste dia.":"Tudo o que você planejou, em um só lugar.";
}
function render(){
  updateNavigation();renderStats();renderCalendar();
  if(currentView==="date"){
    const q=$("#searchInput").value.trim().toLowerCase(),status=$("#statusFilter").value,priority=$("#priorityFilter").value;
    const filtered=tasks.filter(t=>t.date===selectedDate&&(!q||[t.title,t.description,t.category].join(" ").toLowerCase().includes(q))&&(status==="all"||(status==="done"?t.done:!t.done))&&(priority==="all"||t.priority===priority)).sort((a,b)=>(a.time||"99:99").localeCompare(b.time||"99:99"));
    const list=$("#taskList");list.innerHTML="";$("#emptyState").style.display=filtered.length?"none":"block";
    filtered.forEach(task=>list.appendChild(createTaskElement(task,false)));
    $("#listSummary").textContent=`${filtered.length} ${filtered.length===1?"compromisso":"compromissos"}`;
  }else renderTasks();
}
function setView(view){currentView=view;activeCategory=null;render();}
function init(){
  const now=new Date(),hour=now.getHours();$("#pageTitle").innerHTML=`${hour<12?"Bom dia":hour<18?"Boa tarde":"Boa noite"}! <span class="wave">✦</span>`;
  $("#headerDate").textContent=now.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"});$("#year").textContent=now.getFullYear();
  $("#openTaskModal").addEventListener("click",()=>openModal());$("#openTaskModal2").addEventListener("click",()=>openModal());$("#emptyAdd").addEventListener("click",()=>openModal());
  $("#closeModal").addEventListener("click",closeModal);$("#cancelModal").addEventListener("click",closeModal);$("#taskModal").addEventListener("click",e=>{if(e.target===$("#taskModal"))closeModal();});
  $("#taskForm").addEventListener("submit",addOrUpdateTask);
  $$(".nav-link").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
  $$(".category-link").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.category;currentView="all";render();}));
  ["searchInput","statusFilter","priorityFilter"].forEach(id=>$("#"+id).addEventListener(id==="searchInput"?"input":"change",render));
  $("#clearFilters").addEventListener("click",()=>{$("#searchInput").value="";$("#statusFilter").value="all";$("#priorityFilter").value="all";activeCategory=null;currentView="today";render();});
  $("#prevMonth").addEventListener("click",()=>{calendarDate.setMonth(calendarDate.getMonth()-1);renderCalendar();});
  $("#nextMonth").addEventListener("click",()=>{calendarDate.setMonth(calendarDate.getMonth()+1);renderCalendar();});
  $("#themeToggle").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem(THEME_KEY,document.body.classList.contains("dark")?"dark":"light");$("#themeToggle").textContent=document.body.classList.contains("dark")?"☀":"☾";});
  if(localStorage.getItem(THEME_KEY)==="dark"){document.body.classList.add("dark");$("#themeToggle").textContent="☀";}
  $("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#searchInput").focus();}});
  render();
}
init();