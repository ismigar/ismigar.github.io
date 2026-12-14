import { webkit } from 'playwright';
const browser = await webkit.launch({headless:false});
try {
  const page = await browser.newPage();
  const url = 'https://alternativeto.net/software/gnosi--your-digital-second-brain-/about/';
  const res = await page.goto(url,{waitUntil:'domcontentloaded'});
  console.log(res.status(), await page.title()); if (!res.ok()) throw Error('Listing unavailable');
  await page.getByRole('heading',{name:'Gnosi',exact:true}).first().waitFor({timeout:15000});
  console.log((await page.locator('body').innerText()).split('\n').filter(line=>/like|comment|review/i.test(line)).slice(0,10));
} finally { await browser.close(); }
