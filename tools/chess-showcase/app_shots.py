import asyncio, os, base64
from playwright.async_api import async_playwright as P
from PIL import Image
U='file://'+os.path.expanduser('~/repos/chess-src/Chess Board/webapp/dist/chessboard.html').replace(' ','%20')
S=os.path.expanduser('~/repos/Sensei82013-github-io/'); O=S+'projects/chess/showcase/img/'
F='@font-face{font-family:"Roboto Mono";src:url(data:font/ttf;base64,'+base64.b64encode(open(S+'assets/robotomono-regular.ttf','rb').read()).decode()+');font-weight:400}'
async def m():
  async with P() as p:
    b=await p.chromium.launch(); g=await (await b.new_context(viewport={'width':1280,'height':860},device_scale_factor=1.25)).new_page()
    async def shot(n):
      await g.screenshot(path=n+'.png'); Image.open(n+'.png').convert('RGB').save(O+n+'.webp',quality=84,method=6)
    await g.goto(U); await g.add_style_tag(content=F); await g.evaluate('document.fonts.load("14px \\"Roboto Mono\\"")'); await g.wait_for_timeout(800)
    await g.get_by_text('Skip setup').click(); await g.wait_for_timeout(700); await shot('app-play')
    await g.locator('.tab',has_text='Learn').click(); await g.wait_for_timeout(500); await shot('app-learn')
    await g.locator('.tab',has_text='Board').click(); await g.get_by_role('button',name='Rainbow').click(); await g.wait_for_timeout(1600); await shot('app-lights')
    await g.get_by_role('button',name='Off',exact=True).click()
    await g.locator('.tab',has_text='Play').click(); await g.get_by_text('Face to Face').click(); await g.wait_for_timeout(700)
    print((await g.inner_text('#panel'))[:500]); await g.screenshot(path='f2f.png')
    await b.close()
asyncio.run(m())
