import {vi,it,expect} from 'vitest';
const m=vi.hoisted(()=>({mode:'ok',terminate:vi.fn()}));
vi.mock('node:worker_threads',()=>({Worker:class {handlers:Record<string,Function>={};constructor(){queueMicrotask(()=>{if(m.mode==='ok')this.handlers.message?.({status:200,body:{text:'parsed text'}});if(m.mode==='error')this.handlers.error?.(new Error('do not echo'))})}once(event:string,fn:Function){this.handlers[event]=fn;return this}terminate(){return m.terminate() ?? Promise.resolve(0)}}}));
import {runPdfJob} from './pdf-runner';
import {groundPlan} from './ground';
it('成功后终止解析线程',async()=>{m.mode='ok';m.terminate.mockClear();expect((await runPdfJob(new Uint8Array([1]))).status).toBe(200);expect(m.terminate).toHaveBeenCalledOnce()});
it('挂起的PDF任务可超时终止，不返回部分文本',async()=>{m.mode='hang';const result=await runPdfJob(new Uint8Array([1]),5);expect(result.status).toBe(504);expect(result.body.text).toBeUndefined()});
it('限制同时解析的文件数量并在结束后释放槽位',async()=>{m.mode='hang';const a=runPdfJob(new Uint8Array([1]),10),b=runPdfJob(new Uint8Array([1]),10);expect((await runPdfJob(new Uint8Array([1]),10)).status).toBe(429);await Promise.all([a,b]);m.mode='ok';expect((await runPdfJob(new Uint8Array([1]))).status).toBe(200)});
it('盲法的原句不能作为已设置对照的证据',()=>{const r=groundPlan('采用盲法进行测量。',{control:'yes',quotes:{control:'采用盲法'}});expect(r.accepted).not.toContain('control');expect(r.facts.control).toBe('unknown')});

it('解析结果返回后，线程退出前仍保留并发配额', async () => {
  m.mode = 'ok';
  const release: Array<(code: number) => void> = [];
  m.terminate.mockImplementationOnce(() => new Promise<number>(r => release.push(r)))
    .mockImplementationOnce(() => new Promise<number>(r => release.push(r)));
  const a = runPdfJob(new Uint8Array([1]));
  const b = runPdfJob(new Uint8Array([1]));
  try {
    await Promise.resolve();
    expect(release).toHaveLength(2);
    expect((await runPdfJob(new Uint8Array([1]))).status).toBe(429);
  } finally {
    release.forEach(r => r(0));
    await Promise.all([a, b]);
  }
  expect((await runPdfJob(new Uint8Array([1]))).status).toBe(200);
});
