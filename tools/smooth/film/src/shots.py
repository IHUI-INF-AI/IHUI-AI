# Pictures of the made-up windows, by Edge without a window.
import asyncio, os
from playwright.async_api import async_playwright

W = {1: [1, 2, 3], 21: range(10), 41: range(16), 42: [0], 61: range(7), 62: [1, 2]}


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='msedge')
        url = 'file:///' + os.path.abspath('film/win/w.html').replace('\\', '/')

        async def one(i, ks):
            c = await b.new_context(viewport=dict(width=1232, height=773), device_scale_factor=3 if i == 61 else 2)
            g = await c.new_page()
            for k in ks:
                await g.goto(f'{url}?id={i}&k={k}')
                await g.wait_for_timeout(60)
                await g.screenshot(path=f'film/win/{i}_{k}.png')

        await asyncio.gather(*[one(i, ks) for i, ks in W.items()])
        await b.close()


asyncio.run(main())
