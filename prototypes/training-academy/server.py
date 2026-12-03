#!/usr/bin/env python3
"""Local-only bridge for ŠTA. Keeps API token out of filenames and browser cross-origin requests."""
import json, os, sys, webbrowser, urllib.request, urllib.error, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
ROOT=Path(__file__).resolve().parent
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self, fmt,*args):
        # Never log headers, bodies or API keys
        if not self.path.startswith('/groq/'):
            super().log_message(fmt,*args)
    def send_json(self,status,payload):
        body=json.dumps(payload).encode('utf-8');self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
    def do_GET(self):
        if self.path=='/health':return self.send_json(200,{'ok':True,'bridge':'Groq local proxy','api_key_configured':bool(os.environ.get('GROQ_API_KEY','').strip())})
        if self.path=='/groq/models':return self.forward('GET','models',None)
        return super().do_GET()
    def do_POST(self):
        if self.path!='/groq/chat/completions':return self.send_json(404,{'error':{'message':'Unknown endpoint'}})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=131072:raise ValueError('Invalid payload length (max 128 KB)')
            body=self.rfile.read(size);json.loads(body)
        except (ValueError,json.JSONDecodeError) as e:
            return self.send_json(400,{'error':{'message':str(e)}})
        return self.forward('POST','chat/completions',body)
    def forward(self,method,endpoint,body):
        auth=self.headers.get('Authorization','')
        if not auth.startswith('Bearer ') or len(auth)<15:
            env_key=os.environ.get('GROQ_API_KEY','').strip()
            auth='Bearer '+env_key if env_key else ''
        if not auth.startswith('Bearer ') or len(auth)<15:
            return self.send_json(401,{'error':{'message':'No Groq API key configured. Enter a key in the game or set GROQ_API_KEY in the terminal.'}})
        url='https://api.groq.com/openai/v1/'+endpoint
        headers={'Authorization':auth,'Accept':'application/json','User-Agent':'SkodaTrainingAcademy/1.1 (local Groq integration)'}
        if body:headers['Content-Type']='application/json'
        req=urllib.request.Request(url,method=method,headers=headers,data=body)
        try:
            with urllib.request.urlopen(req,timeout=35) as res:
                payload=res.read(1024*1024)
                self.send_response(res.status)
                self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store')
                self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
        except urllib.error.HTTPError as ex:
            err=ex.read(8192);self.send_response(ex.code)
            self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(err)));self.end_headers();self.wfile.write(err)
        except Exception as ex:
            self.send_json(502,{'error':{'message':'Groq network connection failed: '+str(ex)}})
if __name__=='__main__':
    os.chdir(ROOT)
    httpd=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    port=httpd.server_address[1];url=f'http://127.0.0.1:{port}/'
    print('Škoda Training Academy — local Groq bridge');print('Open '+url);print('Press Ctrl+C to stop.')
    threading.Timer(.75,lambda:webbrowser.open(url)).start()
    try:httpd.serve_forever()
    except KeyboardInterrupt:print('\nStopped.')
    finally:httpd.server_close()
