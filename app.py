"""Hugging Face ZeroGPU deployment. Docker runs Node independently."""
import os
import subprocess
import time
from pathlib import Path
import spaces
import torch
import gradio as gr
import httpx
import nodejs_wheel
from starlette.routing import Route
from starlette.requests import Request
from starlette.responses import Response

base = 'http://127.0.0.1:8091'

async def relay(request: Request):
    path = request.url.path
    headers = {k:v for k,v in request.headers.items() if k in ('content-type','authorization')}
    async with httpx.AsyncClient(timeout=180,trust_env=False) as client:
        result = await client.request(request.method,base+path,content=await request.body(),headers=headers)
    return Response(result.content,status_code=result.status_code,
                    headers={'content-type':result.headers['content-type'],'cache-control':'no-store'})

@spaces.GPU(duration=10)
def similar(messages):
    """Find near-duplicate messages in a batch without exposing their text in results."""
    lines = [s.lower().strip()[:300] for s in messages.splitlines() if s.strip()][:1000]
    if len(lines) < 2:
        return []
    features = torch.zeros((len(lines),8192))
    for i,line in enumerate(lines):
        grams = [hash(line[j:j+3]) % 8192 for j in range(len(line)-2)]
        if grams:
            features[i,grams] = 1
    x = torch.nn.functional.normalize(features.cuda())
    scores = (x @ x.T).triu(1)
    pairs = (scores >= 0.65).nonzero()[:100]
    values = scores[pairs[:,0],pairs[:,1]].tolist()
    return [[i+1,j+1,round(v,3)] for (i,j),v in zip(pairs.tolist(),values)]

if __name__ == '__main__':
    node = Path(nodejs_wheel.__file__).parent / 'bin' / 'node'
    process = subprocess.Popen([str(node) if node.exists() else 'node', 'server.mjs'],
                               env={**os.environ,'PORT':'8091','ENABLE_EVAL':'1','DATA_DIR':'/tmp/relay'})
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError('Node service stopped')
        try:
            httpx.get(base+'/health',trust_env=False).raise_for_status()
            break
        except httpx.ConnectError:
            time.sleep(.25)
    with gr.Blocks(analytics_enabled=False) as panel:
        gr.Markdown('# Relay · duplicate review\n[Open rescue desk](/) · Use only synthetic examples, one per line.')
        messages = gr.Textbox(lines=6,value='Please deliver tomorrow morning\nPlease deliver tomorrow morning!\nReturn to sender')
        gr.Button('Find similar messages').click(similar,inputs=messages,outputs=gr.Dataframe(headers=['Row','Similar row','Cosine score']))
    web, _, _ = panel.launch(prevent_thread_lock=True,show_error=False)
    # Keep Gradio's UI on a dedicated page and serve the desk at the root.
    home = next(r for r in web.router.routes if getattr(r,'path',None)=='/' and 'GET' in getattr(r,'methods',set()))
    async def review(scope, receive, send):
        await home.handle(scope, receive, send)
    from starlette.routing import Mount
    web.router.routes[:0] = [
        Route('/',relay,methods=['GET']),
        Route('/health',relay,methods=['GET']),
        Route('/api/cases',relay,methods=['GET','POST']),
        Route('/api/cases/{path:path}',relay,methods=['GET','POST']),
        Route('/api/eval/{path:path}',relay,methods=['POST']),
        Mount('/review',app=review),
    ]
    panel.block_thread()
