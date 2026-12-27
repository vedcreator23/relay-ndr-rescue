"""Free Gradio Space entrypoint. Docker users run Node directly."""
import os
import subprocess
import time
from pathlib import Path
import gradio as gr
import httpx
import uvicorn
from fastapi import FastAPI, Request, Response
import nodejs_wheel

node = Path(nodejs_wheel.__file__).parent / 'bin' / 'node'
process = subprocess.Popen([str(node) if node.exists() else 'node', 'server.mjs'],
                           env={**os.environ, 'PORT':'7861', 'ENABLE_EVAL':'1','DATA_DIR':'/tmp/relay'})
base = 'http://127.0.0.1:7861'
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

@app.get('/')
@app.get('/health')
@app.api_route('/api/{path:path}', methods=['GET','POST'])
async def forward(request: Request, path: str = ''):
    url = base + request.url.path
    headers = {k:v for k,v in request.headers.items() if k in ('content-type','authorization')}
    async with httpx.AsyncClient(timeout=180,trust_env=False) as client:
        result = await client.request(request.method,url,content=await request.body(),headers=headers)
    return Response(result.content,status_code=result.status_code,
                    headers={'content-type':result.headers['content-type'],'cache-control':'no-store'})

def check():
    with httpx.Client(base_url=base,trust_env=False) as client:
        result = client.get('/api/cases').raise_for_status().json()
        return {'service':'ready','demo_cases':len(result['rows']),'estimated_message_cost_inr':result['cost']}

with gr.Blocks() as panel:
    gr.Markdown('# Relay · service check\n[Open the rescue desk](/)')
    gr.Button('Check demo service').click(check,outputs=gr.JSON())
app = gr.mount_gradio_app(app,panel,path='/diagnostics')
if __name__ == '__main__':
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError('Node service stopped')
        try:
            check()
            break
        except httpx.ConnectError:
            time.sleep(.25)
    uvicorn.run(app,host='0.0.0.0',port=7860,access_log=False)
