#!/usr/bin/env python3
"""Direct Groq connection test: bypasses the game and local bridge."""
import os,json,urllib.request,urllib.error,ssl
key=os.environ.get('GROQ_API_KEY','').strip()
if not key:
 print('NO KEY: enter the Groq API key');raise SystemExit(2)
url='https://api.groq.com/openai/v1/chat/completions'
body=json.dumps({'model':'openai/gpt-oss-120b','messages':[{'role':'user','content':'Reply ONLY: CONNECTED'}],'max_tokens':32}).encode()
req=urllib.request.Request(url,data=body,headers={'Authorization':'Bearer '+key,'Content-Type':'application/json','Accept':'application/json','User-Agent':'SkodaTrainingAcademy/1.1 (Groq connection test)'},method='POST')
try:
 with urllib.request.urlopen(req,timeout=25) as r:
  obj=json.load(r)
  print('HTTP',r.status,'— REAL GROQ API CONNECTED')
  print('RESPONSE:',obj.get('choices',[{}])[0].get('message',{}).get('content','')[:200]);raise SystemExit(0)
except urllib.error.HTTPError as e:
 print('HTTP',e.code,'— GROQ REJECTED THE DIRECT REQUEST')
 data=e.read(2048).decode('utf-8','replace')
 try:
  j=json.loads(data);print('ERROR:',str(j.get('error',{}).get('message') or j.get('message') or 'Unknown')[:350])
 except: print('ERROR:',data[:350])
 print('This test bypasses the game entirely. 401/403 here is not a game JavaScript bug.')
 raise SystemExit(1)
except Exception as e:
 print('NETWORK ERROR:',type(e).__name__,str(e)[:250]);raise SystemExit(3)
