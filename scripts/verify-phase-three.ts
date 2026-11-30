import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium,type Browser,type BrowserContext,type Locator,type Page } from "playwright";

const baseURL=process.env.UZHAVAR_BASE_URL??"http://localhost:3000";
const screens=process.env.UZHAVAR_SCREENSHOT_DIR;
const address="12 Beach Road, Palavakkam, Chennai";
const sample="75 கிலோ வெண்டைக்காய் ₹36";

async function login(page:Page,demo:string,route:string) {
  await page.goto("/login");
  await page.getByRole("button",{name:"Demo accounts",exact:true}).click();
  await page.getByRole("button",{name:demo,exact:true}).click();
  const reply=page.waitForResponse(response=>response.url().endsWith("/api/auth/login")&&response.request().method()==="POST");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  assert.equal((await reply).status(),200);
  await page.waitForURL("**"+route,{waitUntil:"domcontentloaded"});
}

async function capture(page:Page,name:string) {
  const state=await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map(async image=>{
      if(!image.closest("dialog") && image.loading==="lazy") return;
      try {await image.decode();} catch {}
    }));
    return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      broken:Array.from(document.images).filter(image=>image.complete&&!image.naturalWidth).length};
  });
  assert.equal(state.broken,0,name+" has broken images");
  assert(state.overflow<=1,name+" overflows by "+state.overflow+"px");
  if(screens) await page.screenshot({path:join(screens,name+".png"),animations:"disabled"});
}

async function environment(browser:Browser,width:number,reducedMotion:"reduce"|"no-preference"="no-preference") {
  const context=await browser.newContext({baseURL,viewport:{width,height:960},reducedMotion});
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  return {context,page};
}
async function value(locator:Locator) {
  const raw=await locator.getAttribute("data-value");
  assert(raw!==null);
  return Number(raw);
}

async function exerciseSimulator(page:Page,measure:boolean) {
  await page.getByText("Fair-price simulator",{exact:true}).first().click();
  const simulator=page.getByRole("region",{name:"Fair-price simulator",exact:true}).first();
  const range=simulator.getByRole("slider",{name:"Quantity",exact:true});
  const start=await range.boundingBox();
  assert(start);
  const sum=simulator.locator(".simulator-impact .motion-number").first();
  const farmPerKg=await value(simulator.locator(".price-comparison").first().locator("li .motion-number").first());
  const retailPerKg=await value(simulator.locator(".price-comparison").last().locator(".price-comparison-title .motion-number"));
  await page.mouse.move(start.x+9,start.y+start.height/2);
  await page.mouse.down();
  await page.mouse.move(start.x+start.width-4,start.y+start.height/2,{steps:25});
  await page.mouse.up();
  await range.press("End");
  assert.equal(await range.inputValue(),"500");
  assert.equal(await value(sum),farmPerKg*500-Math.round(retailPerKg*500*.4));
  const end=await range.boundingBox();
  assert(end&&Math.abs(end.x-start.x)<1&&Math.abs(end.y-start.y)<1&&Math.abs(end.width-start.width)<1,"Range shifted during drag");
  if(measure) {
    const timing=await range.evaluate(async element=>{
      const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      const intervals:number[]=[];
      let last=0;
      for(let i=0;i<=45;i++) {
        const now=await new Promise<number>(resolve=>requestAnimationFrame(resolve));
        if(last) intervals.push(now-last);
        last=now;
        set.call(element,String(1+i*11));element.dispatchEvent(new Event("input",{bubbles:true}));
      }
      const sorted=intervals.sort((a,b)=>a-b);
      return {median:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.floor(sorted.length*.95)]};
    });
    assert(timing.median<26,"Simulator exceeded the frame budget: "+JSON.stringify(timing));
    console.log("Simulator frame intervals (ms)",JSON.stringify(timing));
  }
  await simulator.getByRole("button",{name:"25 kg",exact:true}).click();
  assert.equal(await range.inputValue(),"25");
  await page.waitForFunction(()=>document.querySelector(".simulator-strip[open] .detail-row strong .motion-number [aria-hidden]")?.textContent==="25 kg");
  return simulator;
}

function fakeSpeech(context:BrowserContext) {
  return context.addInitScript({content:`(() => {
    const transcript = ${JSON.stringify(sample)};
    class TestRecognition {
      start() {
        const interim=Object.assign([{transcript:transcript.split(" ").slice(0,2).join(" ")}],{isFinal:false});
        this.onresult?.({results:[interim]});
        this.handle=window.setTimeout(()=>{
          const final=Object.assign([{transcript}],{isFinal:true});
          this.onresult?.({results:[final]});this.onend?.();
        },1700);
      }
      abort(){window.clearTimeout(this.handle);this.onend?.();}
    }
    Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:TestRecognition});
  })();`});
}

async function verify(browser:Browser) {
  const buyer=await environment(browser,1440);
  const farmer=await environment(browser,1440);
  const wholesaler=await environment(browser,1440);
  const driver=await environment(browser,1440);
  const admin=await environment(browser,1440);
  const errors:string[]=[];
  for(const {page} of [buyer,farmer,wholesaler,driver,admin]) page.on("pageerror",error=>errors.push(error.message));
  try {
    const bp=buyer.page,fp=farmer.page,wp=wholesaler.page,dp=driver.page,ap=admin.page;
    await farmer.context.grantPermissions(["microphone"]);
    await fakeSpeech(farmer.context);
    await login(bp,"Home Buyer","/market");
    await bp.bringToFront();
    await exerciseSimulator(bp,true);
    await capture(bp,"market-simulator-1440");
    const all=bp.getByRole("button",{name:"All produce",exact:true});
    await bp.getByRole("button",{name:"Fruits",exact:true}).click();
    assert.equal(await all.getAttribute("aria-pressed"),"false");
    await all.click();
    const onion=bp.locator(".produce-card").filter({has:bp.getByRole("button",{name:"View Small Onion",exact:true})}).first();
    await onion.getByRole("button",{name:"View Small Onion",exact:true}).click();
    const trace=bp.getByRole("dialog",{name:"Crop traceability",exact:true});
    const pass=trace.locator("[data-origin-pass]");
    const bounds=await pass.boundingBox();
    assert(bounds);
    await pass.hover({position:{x:Math.floor(bounds.width*.75),y:12}});
    await bp.waitForFunction(()=>document.querySelector<HTMLElement>("dialog[open] [data-origin-pass]")?.style.transform.includes("rotateY"));
    await trace.getByRole("img",{name:"Batch QR code"}).scrollIntoViewIfNeeded();
    await trace.locator(".scan-beam").waitFor({state:"attached"});
    await capture(bp,"origin-pass-1440");
    await trace.getByRole("link",{name:"Open trace",exact:true}).click();
    await bp.waitForURL("**/trace/LISTING-*");
    await bp.locator("[data-origin-pass]").waitFor();
    await bp.getByRole("img",{name:"Batch QR code"}).waitFor();
    await bp.locator(".scan-beam").waitFor({state:"attached"});
    await capture(bp,"trace-1440");
    await bp.goto("/market");

    await login(fp,"Farmer","/farmer");
    await fp.bringToFront();
    await fp.getByRole("button",{name:sample,exact:true}).click();
    await fp.locator('.voice-signal[data-mode="sample"]').waitFor();
    assert.equal(await fp.locator(".voice-waveform span").count(),24);
    await fp.locator("[data-voice-confirmation]").waitFor();
    assert.equal(await fp.locator(".voice-transcript mark").count(),3);
    await capture(fp,"voice-tokens-1440");
    const micResponse=fp.waitForResponse(response=>response.url().endsWith("/api/voice/parse")&&response.request().method()==="POST");
    await fp.getByRole("button",{name:"Speak",exact:true}).click();
    await fp.locator('.voice-signal[data-mode="mic"][data-source="mic"]').waitFor();
    assert.equal((await micResponse).status(),200);
    await fp.locator("[data-voice-confirmation]").waitFor();
    assert.equal(await fp.locator(".voice-transcript mark").count(),3);
    const farmerWallet=fp.locator(".wallet-value .motion-number");
    const farmerBefore=await value(farmerWallet);

    await bp.bringToFront();
    await onion.getByRole("button",{name:"Add",exact:true}).click();
    await onion.getByRole("button",{name:"Remove 1 kg of Small Onion",exact:true}).waitFor();
    await bp.getByRole("button",{name:"Cart · 1",exact:true}).waitFor();
    await bp.locator(".cart-fly").waitFor({state:"attached"});
    await bp.getByRole("button",{name:"Cart · 1",exact:true}).click();
    await bp.getByLabel("Delivery address",{exact:true}).fill(address);
    const checkoutResponse=bp.waitForResponse(response=>response.url().endsWith("/api/orders")&&response.request().method()==="POST");
    await bp.getByRole("button",{name:"Pay via UPI Escrow",exact:true}).click();
    const checkout=await checkoutResponse;
    assert.equal(checkout.status(),200);
    const {orders:[created]}=await checkout.json();
    await bp.locator("[data-system-event]").first().waitFor();

    await bp.goto("/market/group-buy");
    const pool=bp.locator(".pool-card").first();
    const meter=pool.getByRole("progressbar");
    const capacity=Number(await meter.getAttribute("aria-valuemax"));
    const kg=capacity-Number(await meter.getAttribute("aria-valuenow"));
    assert(kg>0);
    await pool.getByRole("button",{name:"Join pool",exact:true}).click();
    await bp.getByLabel("Quantity (kg)",{exact:true}).fill(String(kg));
    await bp.getByLabel("Delivery address",{exact:true}).fill(address);
    await bp.getByRole("dialog").getByRole("button",{name:"Join pool",exact:true}).click();
    await pool.getByText(/Transit unlocked/).waitFor();
    assert.equal(Number(await meter.getAttribute("aria-valuenow")),capacity);
    await capture(bp,"group-buy-1440");

    await login(wp,"Bulk Buyer","/b2b");
    const bulkRow=wp.getByRole("row").filter({hasText:"Small Onion"}).first();
    await bulkRow.getByRole("button",{name:"Place bid",exact:true}).click();
    const bid=wp.getByRole("dialog",{name:"Place a bid",exact:true});
    const price=bid.locator('input[name="price"]');
    const bidAmount=Number(await price.inputValue())+2;
    await price.fill(String(bidAmount));
    await bid.getByLabel("Delivery address",{exact:true}).fill(address);
    await bid.getByRole("button",{name:"Submit bid",exact:true}).click();
    await bulkRow.locator('[data-live-bid="'+bidAmount+'"]').waitFor();
    await wp.locator(".live-bid-highlight").waitFor({state:"attached"});
    await fp.bringToFront();
    await fp.locator('[data-live-bid="'+bidAmount+'"]').waitFor({state:"attached"});
    await capture(wp,"bid-1440");

    await bp.goto("/orders");
    const order=bp.locator(".order-card").filter({hasText:created.orderCode});
    await order.getByRole("button",{name:"City hub",exact:true}).click();
    await order.locator(".route-checkpoint").getByText("Chennai Hub",{exact:true}).or(order.locator(".route-checkpoint").getByText("Chennai South Hub",{exact:true})).waitFor();
    await order.locator('[data-vault-state="held"]').waitFor();
    await capture(bp,"route-1440");

    await login(dp,"Logistics","/logistics");
    const run=dp.locator(".run-card").filter({hasText:created.logisticsRun.runCode});
    await run.getByRole("button",{name:"Scan & pick up",exact:true}).click();
    await dp.locator("dialog .scan-beam").waitFor({state:"attached"});
    await dp.getByPlaceholder("BATCH-UZH-…").fill(created.logisticsRun.batchQrCode);
    const checked=dp.locator('dialog [data-scan-state="verified"]').waitFor({state:"attached"});
    await dp.getByRole("button",{name:"Confirm pickup",exact:true}).click();
    await checked;
    await run.locator('[data-route-stage="1"]').waitFor();
    await run.getByRole("button",{name:"Confirm delivery & release escrow",exact:true}).click();
    await dp.getByPlaceholder("BATCH-UZH-…").fill(created.logisticsRun.batchQrCode);
    const delivered=dp.waitForResponse(response=>response.url().includes("/api/logistics/runs/")&&response.request().method()==="PATCH");
    await dp.getByRole("button",{name:"Confirm & release escrow",exact:true}).click();
    const response=await delivered;
    assert.equal(response.status(),200);
    const settlement=await response.json();
    assert.equal(settlement.farmerPaidAmount,created.farmerPayoutAmount);
    await dp.locator('.settlement-summary [data-escrow-release="released"]').waitFor();
    assert.equal(await dp.locator(".settlement-summary .harvest-grains ellipse").count(),18);
    await dp.locator("[data-system-event]").first().waitFor();
    await dp.locator(".settlement-summary").scrollIntoViewIfNeeded();
    await capture(dp,"settlement-1440");
    await run.locator('[data-route-stage="3"]').scrollIntoViewIfNeeded();
    await capture(dp,"route-delivered-1440");
    await fp.bringToFront();
    await fp.locator('.wallet-value .motion-number[data-value="'+(farmerBefore+created.farmerPayoutAmount)+'"]').waitFor();
    await bp.bringToFront();
    await order.locator('[data-vault-state="released"]').waitFor();
    await order.locator('[data-route-stage="3"]').waitFor();

    await login(ap,"Admin","/admin");
    await ap.getByRole("button",{name:"Escrow disputes",exact:true}).click();
    await ap.getByRole("button",{name:"Resolve",exact:true}).first().click();
    await ap.getByLabel("Resolution note",{exact:true}).fill("Verified the delivery record for the demo.");
    await ap.getByRole("button",{name:"Confirm resolution",exact:true}).click();
    await ap.locator('.settlement-summary [data-vault-state="released"]').waitFor();
    await ap.locator("[data-system-event]").first().waitFor();
    assert.deepEqual(errors,[],"Browser runtime errors");
    console.log("Cross-role checkout, pool target, bid, QR pickup, delivery and admin release passed.");
  } finally {
    await Promise.all([buyer,farmer,wholesaler,driver,admin].map(({context})=>context.close()));
  }
}

async function reducedAndResponsive(browser:Browser) {
  for(const [width,mode] of [[768,"no-preference"],[390,"no-preference"],[390,"reduce"]] as const) {
    const {page,context}=await environment(browser,width,mode);
    const label=width+(mode==="reduce"?"-reduced":"");
    try {
      await login(page,"Home Buyer","/market");
      await exerciseSimulator(page,false);
      await capture(page,"market-simulator-"+label);
      await page.goto("/trace/LISTING-demo-shallots");
      await page.locator("[data-origin-pass]").waitFor();
      await page.getByRole("img",{name:"Batch QR code"}).waitFor();
      if(mode==="reduce") {
        assert.equal(await page.locator(".scan-beam").count(),0);
        await page.locator("[data-origin-pass]").hover();
        assert(!(await page.locator("[data-origin-pass]").getAttribute("style"))?.includes("rotate"));
      } else await page.locator(".scan-beam").waitFor({state:"attached"});
      await capture(page,"trace-"+label);
    } finally {
      await context.close();
    }
  }
  console.log("Tablet and mobile layouts and reduced-motion mode passed.");
}

async function main() {
  if(screens) await mkdir(screens,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.UZHAVAR_BROWSER_PATH,
    args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
  try {await verify(browser);await reducedAndResponsive(browser);}
  finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
