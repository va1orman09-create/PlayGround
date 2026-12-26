#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
DEPLOYMENT_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

# This is a dependency-free static app; copying its source assets is the build.
mkdir -p dist
/usr/bin/time -p cp -a public/. dist/
test -s dist/index.html
mkdir -p "$DEPLOYMENT_DIR"
PROJECT_DIR="$PROJECT_DIR" DEPLOYMENT_DIR="$DEPLOYMENT_DIR" /usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const out=path.join(process.env.DEPLOYMENT_DIR,"deployment-output.json"); fs.writeFileSync(out, JSON.stringify({project:process.env.PROJECT_DIR,directory:path.join(process.env.PROJECT_DIR,"dist")})+"\n")'

# Serve the built directory in the foreground so the controller owns the process.
PROJECT_DIR="$PROJECT_DIR" PORT="$PORT" /usr/bin/time -p node -e '
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const root=path.join(process.env.PROJECT_DIR,"dist");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
http.createServer((req,res)=>{
  let pathname;
  try { pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname); } catch { res.writeHead(400).end("Bad request"); return; }
  const file=path.resolve(root,"."+pathname);
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end("Forbidden");return;}
  fs.stat(file,(err,stat)=>{
    const target=!err&&stat.isDirectory()?path.join(file,"index.html"):file;
    fs.readFile(target,(readErr,data)=>{if(readErr){res.writeHead(404).end("Not found");return;}res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(data);});
  });
}).listen(Number(process.env.PORT),"0.0.0.0",()=>console.log(`Static game serving on port ${process.env.PORT}`));
'