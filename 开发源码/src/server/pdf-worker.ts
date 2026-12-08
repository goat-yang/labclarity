import {parentPort,workerData} from 'node:worker_threads';
import {extractPdf} from './pdf-text';
try{parentPort?.postMessage(await extractPdf(new Uint8Array(workerData)))}catch{parentPort?.postMessage({status:422,body:{error:'PDF 无法提取文字'}})}
