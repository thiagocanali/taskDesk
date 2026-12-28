import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./TaskDashboard.vue";

type Task = { id:string;title:string;description:string|null;status:"NEW"|"IN_PROGRESS"|"WAITING"|"COMPLETED";priority:"LOW"|"NORMAL"|"HIGH"|"URGENT";dueAt:string|null;origin:string|null;isDemo:boolean;createdAt:string;updatedAt:string };
function makeTask(id:string,title:string,overrides:Partial<Task>={}):Task {
 return {id,title,description:null,status:"NEW",priority:"NORMAL",dueAt:null,origin:null,isDemo:false,createdAt:"2026-11-01T12:00:00.000Z",updatedAt:"2026-11-01T12:00:00.000Z",...overrides};
}
function response(data:unknown,status=200):Response {return new Response(status===204?null:JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});}
let items:Task[];
let fetchMock:ReturnType<typeof vi.fn>;
let failure:string|null;
let historyFailure:string|null;
let listRequests:string[];
function summary() {return {total:items.length,inProgress:items.filter(t=>t.status==="IN_PROGRESS").length,waiting:items.filter(t=>t.status==="WAITING").length,completed:items.filter(t=>t.status==="COMPLETED").length,overdue:0,dueSoon:0};}
async function render(){const wrapper=mount(App);await flushPromises();return wrapper;}
async function renderAttached(){const wrapper=mount(App,{attachTo:document.body});await flushPromises();return wrapper;}
describe("task dashboard with paginated API",()=>{
 beforeEach(()=>{
  vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date("2026-11-08T12:00:00.000Z"));
  items=[];failure=null;historyFailure=null;listRequests=[];
  fetchMock=vi.fn(async (url:string,options?:RequestInit)=>{
   if(url.includes("/tasks/summary")) return response({data:summary()});
   if(url.includes("/tasks?")){
    listRequests.push(url);
    if(failure) return response({error:failure},500);
    const query=new URL(url,"https://example.test").searchParams;
    const filtered=items.filter(t=>(!query.has("status")||t.status===query.get("status"))&&(!query.has("priority")||t.priority===query.get("priority"))&&(!query.has("search")||[t.title,t.description??""].some(text=>text.toLocaleLowerCase().includes(query.get("search")!.toLocaleLowerCase()))));
    const sort=query.get("sort")??"dueAsc";
    filtered.sort((a,b)=>{
      if(sort==="newest")return b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id);
      if(sort==="oldest")return a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id);
      const aDue=a.dueAt??"9999",bDue=b.dueAt??"9999";
      return (sort==="dueDesc"?bDue.localeCompare(aDue):aDue.localeCompare(bDue))||a.id.localeCompare(b.id);
    });
    const page=Number(query.get("page")??1),limit=Number(query.get("limit")??25);
    return response({data:filtered.slice((page-1)*limit,page*limit),pagination:{page,limit,total:filtered.length,totalPages:Math.ceil(filtered.length/limit)}});
   }
   if(url.endsWith("/activities")){
    if(historyFailure) return response({error:historyFailure},500);
    return response({data:[{id:"a1",taskId:"task-1",type:"CREATED",message:"Tarefa criada.",createdAt:"2026-11-08T10:00:00.000Z"}]});
   }
   if(options?.method==="POST"){
    const body=JSON.parse(options.body as string) as Partial<Task>;
    const task=makeTask("created",body.title??"Nova tarefa",body);
    items.unshift(task);return response({data:task},201);
   }
   if(options?.method==="PATCH"){
    const id=url.split("/").pop();const body=JSON.parse(options.body as string) as Partial<Task>;
    const index=items.findIndex(t=>t.id===id);items[index]={...items[index]!,...body};return response({data:items[index]});
   }
   if(options?.method==="DELETE"){
    const id=url.split("/").pop();items=items.filter(t=>t.id!==id);return response(null,204);
   }
   return response({error:"Unexpected request"},404);
  });
  vi.stubGlobal("fetch",fetchMock);
 });
 afterEach(()=>{document.body.innerHTML="";vi.unstubAllGlobals();vi.useRealTimers();vi.restoreAllMocks();});
 it("loads summary separately from first page and loads more without duplicates",async()=>{
  items=Array.from({length:28},(_,i)=>makeTask("task-"+i,"Tarefa "+i));
  const wrapper=await render();
  expect(wrapper.findAll(".task-card")).toHaveLength(25);
  expect(wrapper.text()).toContain("28");
  await wrapper.find(".task-pagination button").trigger("click");await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(28);
  expect(wrapper.text()).toContain("Tarefa 27");
  expect(listRequests[1]).toContain("page=2");
 });
 it("ignores stale load-more results when filters change during pagination",async()=>{
  items=Array.from({length:28},(_,i)=>makeTask("task-"+i,"Tarefa "+i));
  const wrapper=await render();
  let resolvePage!: (value:Response)=>void;
  const pending=new Promise<Response>(resolve=>{resolvePage=resolve;});
  const original=fetchMock.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
  fetchMock.mockImplementation((url:string,options?:RequestInit)=>{
    if(url.includes("page=2")) return pending;
    return original(url,options);
  });
  await wrapper.find(".task-pagination button").trigger("click");
  await wrapper.find("#status-filter").setValue("COMPLETED");
  await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(0);
  resolvePage(response({data:items.slice(25),pagination:{page:2,limit:25,total:28,totalPages:2}}));
  await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(0);
  expect(wrapper.find(".task-pagination").exists()).toBe(false);
 });
 it("applies both filters server-side and preserves global counts",async()=>{
  items=[makeTask("task-1","Alta em andamento",{status:"IN_PROGRESS",priority:"HIGH"}),makeTask("task-2","Normal em andamento",{status:"IN_PROGRESS"}),makeTask("task-3","Alta concluída",{status:"COMPLETED",priority:"HIGH"})];
  const wrapper=await render();
  await wrapper.find("#status-filter").setValue("IN_PROGRESS");
  await wrapper.find("#priority-filter").setValue("HIGH");await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(1);
  expect(wrapper.text()).toContain("Alta em andamento");
  expect(wrapper.text()).not.toContain("Normal em andamento");
  expect(listRequests.at(-1)).toContain("status=IN_PROGRESS");
  expect(listRequests.at(-1)).toContain("priority=HIGH");
 });
 it("aborts pending reads on filter changes and component disposal",async()=>{
  const signals:AbortSignal[]=[];
  fetchMock.mockImplementation((_url:string,options?:RequestInit)=>{
   signals.push(options!.signal as AbortSignal);
   return new Promise(()=>{});
  });
  const wrapper=await render();
  const initial=signals.slice();
  await wrapper.find("#status-filter").setValue("COMPLETED");await flushPromises();
  expect(initial.every(signal=>signal.aborted)).toBe(true);
  const current=signals.slice(initial.length);
  expect(current.length).toBeGreaterThan(0);
  expect(current.every(signal=>!signal.aborted)).toBe(true);
  wrapper.unmount();await flushPromises();
  expect(current.every(signal=>signal.aborted)).toBe(true);
 });
 it("searches title and description and preserves search and sort while loading more",async()=>{
  items=Array.from({length:29},(_,i)=>makeTask("task-"+i,"Projeto "+i,{description:i<27?"Revisar contrato":"Sem correspondência",createdAt:new Date(Date.UTC(2026,10,1,0,0,i)).toISOString()}));
  const wrapper=await render();
  await wrapper.find("#task-search").setValue("contrato");
  await wrapper.find("#task-search").trigger("change");
  await wrapper.find("#task-sort").setValue("newest");
  await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(25);
  expect(wrapper.text()).toContain("Projeto 26");
  expect(wrapper.text()).not.toContain("Projeto 28");
  await wrapper.find(".task-pagination button").trigger("click");
  await flushPromises();
  expect(wrapper.findAll(".task-card")).toHaveLength(27);
  const last=listRequests.at(-1)!;
  expect(last).toContain("page=2");
  expect(last).toContain("search=contrato");
  expect(last).toContain("sort=newest");
 });
 it("reports API errors and retries without presenting stale tasks",async()=>{
  failure="API indisponível";
  const wrapper=await render();
  expect(wrapper.text()).toContain("API indisponível");
  expect(wrapper.findAll(".task-card")).toHaveLength(0);
  failure=null;
  await wrapper.find(".feedback-error .text-button").trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Seu espaço ainda está vazio.");
 });
 it("serializes calendar due dates as stable UTC noon regardless of browser timezone",async()=>{
  const wrapper=await render();
  await wrapper.find("#task-title").setValue("Prazo UTC");
  await wrapper.find("#task-due").setValue("2026-11-12");
  await wrapper.find("form.task-form").trigger("submit");await flushPromises();
  const post=fetchMock.mock.calls.find(([,options])=>options?.method==="POST");
  expect(post).toBeDefined();
  expect(JSON.parse(post![1]!.body as string).dueAt).toBe("2026-11-12T12:00:00.000Z");
 });
 it("creates, edits, changes status and deletes tasks with refreshed counts",async()=>{
  items=[makeTask("task-1","Original")];
  const wrapper=await render();
  await wrapper.find("#task-title").setValue("Nova tarefa");
  await wrapper.find("form.task-form").trigger("submit");await flushPromises();
  expect(wrapper.text()).toContain("Tarefa criada com sucesso.");
  expect(wrapper.findAll(".task-card")).toHaveLength(2);
  await wrapper.find(".task-status-select").setValue("IN_PROGRESS");await flushPromises();
  expect(wrapper.text()).toContain("Status atualizado.");
  await wrapper.find(".task-card .secondary-button").trigger("click");
  const edit=wrapper.find("form.edit-form");
  await edit.find("input[id^=edit-title-]").setValue("Título editado");
  await edit.trigger("submit");await flushPromises();
  expect(wrapper.text()).toContain("Tarefa atualizada.");
  await wrapper.find(".danger-button").trigger("click");await flushPromises();
  await wrapper.find(".danger-button-solid").trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Tarefa excluída.");
  expect(wrapper.findAll(".task-card")).toHaveLength(1);
 });
 it("keeps task history independent of paginated summary",async()=>{
  items=[makeTask("task-1","Histórico")];
  const wrapper=await render();
  await wrapper.findAll("button").find(b=>b.text()==="Histórico")!.trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Tarefa criada.");
  expect(fetchMock.mock.calls.some(([url])=>String(url).endsWith("/activities"))).toBe(true);
 });
 it("shows a scoped history failure and permits retry",async()=>{
  items=[makeTask("task-1","Histórico")];historyFailure="Histórico indisponível";
  const wrapper=await render();
  await wrapper.findAll("button").find(b=>b.text()==="Histórico")!.trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Histórico indisponível");
  historyFailure=null;
  await wrapper.find(".activity-error .text-button").trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Tarefa criada.");
 });
 it("does not delete a task if confirmation is cancelled",async()=>{
  items=[makeTask("task-1","Manter tarefa")];
  const wrapper=await render();
  await wrapper.find(".danger-button").trigger("click");await flushPromises();
  expect(items).toHaveLength(1);
  expect(wrapper.text()).toContain("Confirmar exclusão");
  await wrapper.find(".delete-confirm .secondary-button").trigger("click");await flushPromises();
  expect(items).toHaveLength(1);
  expect(wrapper.find(".delete-confirm").exists()).toBe(false);
  expect(wrapper.text()).toContain("Manter tarefa");
 });
 it("names task actions for assistive technology and exposes history state",async()=>{
  items=[makeTask("task-1","Revisar contrato",{dueAt:"2026-11-10T12:00:00.000Z"})];
  const wrapper=await render();
  expect(wrapper.find("#task-edit-task-1").attributes("aria-label")).toBe("Editar tarefa Revisar contrato");
  expect(wrapper.find("#task-delete-task-1").attributes("aria-label")).toBe("Excluir tarefa Revisar contrato");
  expect(wrapper.text()).toContain("Prazo: 10 de nov. de 2026");
  expect(wrapper.text()).toContain("Prazo próximo");
  const history=wrapper.find("#task-history-task-1");
  expect(history.attributes("aria-expanded")).toBe("false");
  expect(history.attributes("aria-controls")).toBe("activity-task-1");
  expect(history.attributes("aria-label")).toBe("Histórico de Revisar contrato");
  await history.trigger("click");await flushPromises();
  expect(wrapper.find("#task-history-task-1").attributes("aria-expanded")).toBe("true");
  expect(wrapper.find("#task-history-task-1").attributes("aria-label")).toBe("Ocultar histórico de Revisar contrato");
  const panel=wrapper.find("#activity-task-1");
  expect(panel.attributes("role")).toBe("region");
  expect(panel.attributes("aria-label")).toBe("Histórico de Revisar contrato");
 });
 it("moves focus into the edit form and back to the edit control",async()=>{
  items=[makeTask("task-1","Original")];
  const wrapper=await renderAttached();
  await wrapper.find("#task-edit-task-1").trigger("click");await flushPromises();
  expect(document.activeElement?.id).toBe("edit-title-task-1");
  await wrapper.find("form.edit-form .secondary-button").trigger("click");await flushPromises();
  expect(document.getElementById("edit-title-task-1")).toBeNull();
  expect(document.activeElement?.id).toBe("task-edit-task-1");
  wrapper.unmount();
 });
 it("asks for inline confirmation before deleting and restores focus when cancelled",async()=>{
  items=[makeTask("task-1","Manter tarefa")];
  const wrapper=await renderAttached();
  await wrapper.find("#task-delete-task-1").trigger("click");await flushPromises();
  expect(wrapper.find(".delete-confirm").exists()).toBe(true);
  expect(document.activeElement?.id).toBe("task-cancel-delete-task-1");
  expect(fetchMock.mock.calls.some(([,options])=>options?.method==="DELETE")).toBe(false);
  await wrapper.find(".delete-confirm").trigger("keydown",{key:"Escape"});await flushPromises();
  expect(wrapper.find(".delete-confirm").exists()).toBe(false);
  expect(items).toHaveLength(1);
  expect(document.activeElement?.id).toBe("task-delete-task-1");
  wrapper.unmount();
 });
 it("keeps each task history loading indicator independent",async()=>{
  items=[makeTask("task-1","Primeira"),makeTask("task-2","Segunda")];
  const original=fetchMock.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
  const resolvers:Record<string,(value:Response)=>void>={};
  fetchMock.mockImplementation((url:string,options?:RequestInit)=>{
   const match=/\/tasks\/(task-\d)\/activities/.exec(url);
   if(match) return new Promise<Response>(resolve=>{resolvers[match[1]!]=resolve;});
   return original(url,options);
  });
  const wrapper=await render();
  await wrapper.find("#task-history-task-1").trigger("click");await flushPromises();
  expect(wrapper.text()).toContain("Carregando histórico...");
  await wrapper.find("#task-history-task-2").trigger("click");await flushPromises();
  resolvers["task-1"]!(response({data:[{id:"a1",taskId:"task-1",type:"CREATED",message:"Atividade da primeira.",createdAt:"2026-11-08T10:00:00.000Z"}]}));
  await flushPromises();
  expect(wrapper.text()).toContain("Carregando histórico...");
  resolvers["task-2"]!(response({data:[{id:"a2",taskId:"task-2",type:"CREATED",message:"Atividade da segunda.",createdAt:"2026-11-08T10:00:00.000Z"}]}));
  await flushPromises();
  expect(wrapper.text()).toContain("Atividade da segunda.");
  expect(wrapper.text()).not.toContain("Carregando histórico...");
 });
 it("exposes the tasks section as a programmatic focus target",async()=>{
  const wrapper=await render();
  expect(wrapper.find("#tasks").attributes("tabindex")).toBe("-1");
  expect(wrapper.find("#tasks-heading").attributes("tabindex")).toBe("-1");
 });
 it("reapplies the search when the native search clear control is used",async()=>{
  items=[makeTask("task-1","Contrato")];
  const wrapper=await render();
  await wrapper.find("#task-search").setValue("contrato");
  await wrapper.find("#task-search").trigger("change");await flushPromises();
  const before=listRequests.length;
  await wrapper.find("#task-search").setValue("");
  await wrapper.find("#task-search").trigger("search");await flushPromises();
  expect(listRequests.length).toBe(before+1);
  expect(listRequests.at(-1)).not.toContain("search=");
 });
});
