import { createAppServer } from "./http-app";
const port = Number(process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be 1..65535");
const server = createAppServer();
server.requestTimeout = 30000;
server.headersTimeout = 20000;
server.on("error", () => {
  process.stderr.write("无法启动本机服务，请检查端口是否被占用。\n");
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () =>
  process.stdout.write(`实验明鉴独立实验版：http://127.0.0.1:${port}/\n`),
);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => server.close());
