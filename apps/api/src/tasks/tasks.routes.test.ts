import { activityMessage } from "./task-activity.js";
import { describe,expect,it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import type { CreateTaskInput,ListTaskFilters,TaskActivityRecord,TaskRecord,TaskRepository,UpdateTaskInput } from "./task.types.js";
class InMemoryTaskRepository implements TaskRepository {
 private tasks:TaskRecord[]=[];
 private activities:TaskActivityRecord[]=[];
 private sequence=0;
 async list(filters:ListTaskFilters):Promise<TaskRecord[]> {
  const matching=this.tasks.filter(task=>(!filters.status||task.status===filters.status)&&(!filters.priority||task.priority===filters.priority)&&(!filters.search||[task.title,task.description??""].some(text=>text.toLowerCase().includes(filters.search!.toLowerCase()))));
  const sorted=[...matching].sort((a,b)=>{
   if(filters.sort==="newest")return b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id);
   if(filters.sort==="oldest")return a.createdAt.getTime()-b.createdAt.getTime()||a.id.localeCompare(b.id);
   const dateA=a.dueAt?.getTime()??Number.MAX_SAFE_INTEGER,dateB=b.dueAt?.getTime()??Number.MAX_SAFE_INTEGER;
   return (filters.sort==="dueDesc"?dateB-dateA:dateA-dateB)||a.id.localeCompare(b.id);
  });
  return filters.page!==undefined||filters.limit!==undefined?sorted.slice(((filters.page??1)-1)*(filters.limit??50),(filters.page??1)*(filters.limit??50)):sorted;
 }
 async count(filters:ListTaskFilters):Promise<number>{return (await this.list({...filters,page:undefined,limit:undefined})).length;}
 async summary(){return {total:this.tasks.length,inProgress:this.tasks.filter(t=>t.status==="IN_PROGRESS").length,waiting:this.tasks.filter(t=>t.status==="WAITING").length,completed:this.tasks.filter(t=>t.status==="COMPLETED").length,overdue:0,dueSoon:0};}
 async listActivities(taskId:string):Promise<TaskActivityRecord[]>{return this.activities.filter(activity=>activity.taskId===taskId);}
 async addActivity(taskId:string,type:string,message:string):Promise<TaskActivityRecord>{const activity={id:`activity-${this.activities.length+1}`,taskId,type,message,createdAt:new Date()};this.activities.push(activity);return activity;}
 async findById(id:string):Promise<TaskRecord|null>{return this.tasks.find(task=>task.id===id)??null;}
 async create(input:CreateTaskInput):Promise<TaskRecord>{
  const now=new Date(); const task:TaskRecord={id:`task-${++this.sequence}`,title:input.title,description:input.description??null,status:"NEW",priority:input.priority??"NORMAL",dueAt:input.dueAt??null,origin:input.origin??null,isDemo:false,createdAt:now,updatedAt:now};
  this.tasks.push(task);await this.addActivity(task.id,"CREATED","Tarefa criada.");return task;
 }
 async update(id:string,input:UpdateTaskInput):Promise<TaskRecord|null>{
  const index=this.tasks.findIndex(task=>task.id===id);if(index<0)return null;
  const updated={...this.tasks[index],...input,updatedAt:new Date()};for(const field of Object.keys(input) as (keyof UpdateTaskInput)[]){const message=activityMessage(field,this.tasks[index]!,updated as TaskRecord);if(message)await this.addActivity(id,"FIELD_UPDATED",message);}
  this.tasks[index]=updated;return updated;
 }
 async delete(id:string):Promise<boolean>{const count=this.tasks.length;this.tasks=this.tasks.filter(task=>task.id!==id);return this.tasks.length<count;}
}
describe("task endpoints",()=>{
 const repository=new InMemoryTaskRepository();const app=createApp({authenticate:async()=>({id:"test-user"}),taskRepository:repository});
 it("creates a task with safe defaults",async()=>{
  const response=await request(app).post("/api/v1/tasks").send({title:"  Preparar relatório  "});
  expect(response.status).toBe(201);expect(response.body.data).toMatchObject({title:"Preparar relatório",status:"NEW",priority:"NORMAL",isDemo:false});
  const activities=await request(app).get(`/api/v1/tasks/${response.body.data.id}/activities`);
  expect(activities.status).toBe(200);expect(activities.body.data).toHaveLength(1);expect(activities.body.data[0]).toMatchObject({type:"CREATED"});
 });
 it("rejects invalid task data",async()=>{const response=await request(app).post("/api/v1/tasks").send({title:"   ",unexpected:true});expect(response.status).toBe(400);});
 it("lists tasks and supports filters",async()=>{const response=await request(app).get("/api/v1/tasks?status=NEW");expect(response.status).toBe(200);expect(response.body.data).toHaveLength(1);});
 it("searches tasks and validates sort options",async()=>{
  const found=await request(app).get("/api/v1/tasks?search=RELAT%C3%93RIO&sort=newest&page=1&limit=10");
  expect(found.status).toBe(200);
  expect(found.body.pagination.total).toBe(1);
  expect(found.body.data[0].title).toBe("Preparar relatório");
  expect((await request(app).get("/api/v1/tasks?sort=invalid")).status).toBe(400);
  expect((await request(app).get("/api/v1/tasks?search=")).status).toBe(400);
 });
 it("caps legacy list requests while retaining the response shape",async()=>{
  const created=[];
  for(let i=0;i<55;i++)created.push(await repository.create({title:"Legacy cap "+i}));
  const response=await request(app).get("/api/v1/tasks");
  expect(response.status).toBe(200);
  expect(response.body.data).toHaveLength(50);
  expect(response.body.pagination).toBeUndefined();
  const page=await request(app).get("/api/v1/tasks?page=2&limit=50");
  expect(page.body.pagination.total).toBeGreaterThanOrEqual(55);
  expect(page.body.data.length).toBeGreaterThan(0);
  for(const task of created)await repository.delete(task.id);
 });
 it("returns owner task summary without pagination",async()=>{
  const response=await request(app).get("/api/v1/tasks/summary");
  expect(response.status).toBe(200);
  expect(response.body.data).toMatchObject({total:1,inProgress:0,waiting:0,completed:0});
 });
 it("validates pagination bounds without changing existing list responses",async()=>{
  const valid=await request(app).get("/api/v1/tasks?page=1&limit=20&status=NEW");
  expect(valid.body.pagination).toEqual({page:1,limit:20,total:1,totalPages:1});
  expect(valid.status).toBe(200);
  expect(valid.body.data).toEqual(expect.any(Array));
  for(const query of ["page=0","page=-1","page=1.5","limit=0","limit=101","page=abc"]){
   const invalid=await request(app).get("/api/v1/tasks?"+query);
   expect(invalid.status).toBe(400);
  }
 });
 it("records the previous and new status in task history",async()=>{
  const response=await request(app).patch("/api/v1/tasks/task-1").send({status:"IN_PROGRESS"});
  expect(response.status).toBe(200);expect(response.body.data.status).toBe("IN_PROGRESS");
  const activities=await request(app).get("/api/v1/tasks/task-1/activities");
  expect(activities.body.data).toContainEqual(expect.objectContaining({type:"FIELD_UPDATED",message:"Status: Nova → Em andamento"}));
 });
 it("records priority changes and ignores fields that did not change",async()=>{
  const response=await request(app).patch("/api/v1/tasks/task-1").send({priority:"HIGH"});
  expect(response.status).toBe(200);
  const activities=await request(app).get("/api/v1/tasks/task-1/activities");
  expect(activities.body.data).toContainEqual(expect.objectContaining({type:"FIELD_UPDATED",message:"Prioridade: Normal → Alta"}));
  const countBefore=activities.body.data.length;
  await request(app).patch("/api/v1/tasks/task-1").send({priority:"HIGH"});
  const afterNoop=await request(app).get("/api/v1/tasks/task-1/activities");
  expect(afterNoop.body.data).toHaveLength(countBefore);
 });
 it("returns 404 for an unknown task",async()=>{const response=await request(app).get("/api/v1/tasks/missing");expect(response.status).toBe(404);});
 it("deletes a task explicitly",async()=>{const response=await request(app).delete("/api/v1/tasks/task-1");expect(response.status).toBe(204);expect(await repository.findById("task-1")).toBeNull();});
 it("rejects unsupported filters and empty or unknown update fields",async()=>{
  const invalidFilter=await request(app).get("/api/v1/tasks?status=INVALID");
  expect(invalidFilter.status).toBe(400);
  const emptyUpdate=await request(app).patch("/api/v1/tasks/task-1").send({});
  expect(emptyUpdate.status).toBe(400);
  const unknownField=await request(app).patch("/api/v1/tasks/task-1").send({isAdmin:true});
  expect(unknownField.status).toBe(400);
 });
 it("returns 404 for missing task updates, deletion, and activity history",async()=>{
  const update=await request(app).patch("/api/v1/tasks/does-not-exist").send({status:"COMPLETED"});
  const deletion=await request(app).delete("/api/v1/tasks/does-not-exist");
  const history=await request(app).get("/api/v1/tasks/does-not-exist/activities");
  expect(update.status).toBe(404);
  expect(deletion.status).toBe(404);
  expect(history.status).toBe(404);
 });
 it("rejects invalid dates and unexpected query parameters",async()=>{
  const invalidDate=await request(app).post("/api/v1/tasks").send({title:"Tarefa com data inválida",dueAt:"not-a-date"});
  const unexpectedQuery=await request(app).get("/api/v1/tasks?owner=someone");
  expect(invalidDate.status).toBe(400);
  expect(unexpectedQuery.status).toBe(400);
 });
 it("ignores the platform-injected path parameter on Vercel",async()=>{
  const previous=process.env.VERCEL;
  process.env.VERCEL="1";
  try {
   const vApp=createApp({authenticate:async()=>({id:"test-user"}),taskRepository:new InMemoryTaskRepository()});
   const list=await request(vApp).get("/api/v1/tasks?page=1&limit=25&sort=dueAsc&path=tasks");
   expect(list.status).toBe(200);
   expect(list.body.pagination).toEqual({page:1,limit:25,total:0,totalPages:0});
   expect((await request(vApp).get("/api/v1/tasks?path=tasks&owner=someone")).status).toBe(400);
  } finally {
   if(previous===undefined)delete process.env.VERCEL;else process.env.VERCEL=previous;
  }
 });
});

describe("task validation contract",()=>{
 it.each([
  {title:"x".repeat(161)},
  {title:"Valid",description:"x".repeat(5001)},
  {title:"Valid",dueAt:"2026-02-30T12:00:00.000Z"},
  {title:"Valid",ownerId:"11111111-1111-4111-8111-111111111111"},
  {title:42},
 ])("rejects invalid boundary input without changing the error response contract",async payload=>{
  const app=createApp({authenticate:async()=>({id:"test-user"}),taskRepository:new InMemoryTaskRepository()});
  const response=await request(app).post("/api/v1/tasks").send(payload);
  expect(response.status).toBe(400);
  expect(response.body).toMatchObject({error:"Dados da tarefa inválidos.",details:{formErrors:expect.any(Array),fieldErrors:expect.any(Object)}});
 });
 it("accepts maximum-length fields and offset timestamps",async()=>{
  const app=createApp({authenticate:async()=>({id:"test-user"}),taskRepository:new InMemoryTaskRepository()});
  const response=await request(app).post("/api/v1/tasks").send({title:"x".repeat(160),description:"x".repeat(5000),dueAt:"2026-11-11T12:00:00-03:00"});
  expect(response.status).toBe(201);
  expect(response.body.data.dueAt).toBe("2026-11-11T15:00:00.000Z");
 });
});
