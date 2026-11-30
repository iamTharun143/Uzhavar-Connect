import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium,type Locator,type Page } from "playwright";
import QRCode from "qrcode";
import sharp from "sharp";

const baseURL = process.env.UZHAVAR_BASE_URL??"http://localhost:3000";
const output = process.env.UZHAVAR_SCREENSHOT_DIR;

async function verifyQr(image:Locator,url:string) {
  const src = await image.getAttribute("src");
  assert(src && src.startsWith("data:image/png;base64,"));
  const encoded = Buffer.from(src.slice(src.indexOf(",")+1),"base64");
  const {data,info} = await sharp(encoded).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const modules = QRCode.create(url).modules;
  const scale = info.width/(modules.size+8);
  for (let row=0;row<modules.size;row++) {
    for (let column=0;column<modules.size;column++) {
      const x = Math.floor((4.5+column)*scale);
      const y = Math.floor((4.5+row)*scale);
      assert.equal(data[(y*info.width+x)*4]<80,!!modules.get(row,column),"Incorrect QR module");
    }
  }
}

async function verify() {
  if (output) await mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.UZHAVAR_BROWSER_PATH});
  try {
    for (const width of [1440,768,390]) {
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors:string[] = [];
      page.on("pageerror",error=>errors.push(error.message));
      await page.addInitScript(()=>{window.print=()=>{document.documentElement.dataset.receiptPrint="called";};});

      await login(page,"Admin","/admin");
      await page.getByRole("heading",{name:"Farmer verification"}).waitFor();
      await page.getByText("Selvi Murugan",{exact:true}).waitFor();
      await screen("admin-kyc");
      await page.getByRole("button",{name:"Approve",exact:true}).first().click();
      await page.getByLabel("Review reason",{exact:true}).waitFor();
      await close("Approve farmer");
      await page.getByRole("button",{name:"Escrow disputes",exact:true}).click();
      await page.getByRole("button",{name:"Resolve",exact:true}).first().waitFor();
      await screen("admin-disputes");
      await page.getByRole("button",{name:"Resolve",exact:true}).first().click();
      await page.getByLabel("Decision",{exact:true}).selectOption("RESOLVED_PARTIAL");
      await page.getByLabel("Refund amount ₹",{exact:true}).waitFor();
      await screen("resolution");
      await close("Resolve dispute");
      await page.getByRole("button",{name:"Supply chain audit",exact:true}).click();
      await page.getByRole("heading",{name:"Recent settlements",exact:true}).waitFor();
      await screen("admin-audit");

      await login(page,"Farmer","/farmer");
      await page.goto("/farmer/demand");
      await page.getByRole("heading",{name:"Demand matrix",exact:true}).waitFor();
      await page.getByRole("button",{name:"Chennai",exact:true}).click();
      await page.getByRole("meter",{name:"Demand score"}).first().waitFor();
      await screen("demand");
      await page.getByRole("link",{name:"List this crop",exact:true}).first().click();
      const listing = page.getByRole("dialog",{name:"Publish harvest",exact:true});
      const crop = await listing.getByLabel("Crop name",{exact:true}).inputValue();
      assert(crop.length>0);
      await listing.getByLabel("Sample photo",{exact:true}).selectOption("shallots");
      await listing.getByRole("button",{name:"Check freshness grade",exact:true}).click();
      await listing.getByRole("meter",{name:"Freshness score"}).waitFor();
      await screen("photo-check");
      await close("Publish harvest");
      await page.getByRole("button",{name:/^Notifications/}).click();
      const alerts = page.getByRole("dialog",{name:"Notifications",exact:true});
      await alerts.getByRole("button",{name:"SMS / WhatsApp log",exact:true}).click();
      await alerts.getByText("ஒட்டன்சத்திரம் சின்ன வெங்காயம்",{exact:false}).first().waitFor();
      await screen("notification-drawer");
      await close("Notifications");
      await page.getByRole("button",{name:"Switch English or Tamil",exact:true}).click();
      await page.goto("/farmer/demand");
      await page.getByRole("heading",{name:"நகர தேவை",exact:true}).waitFor();
      await page.getByRole("button",{name:"Switch English or Tamil",exact:true}).click();

      await login(page,"Home Buyer","/market");
      await page.goto("/market/subscriptions");
      await page.getByRole("heading",{name:"Your subscriptions",exact:true}).waitFor();
      await page.getByRole("button",{name:"Run weekly dispatch (demo)",exact:true}).waitFor();
      await screen("subscriptions");
      await page.getByRole("button",{name:"Edit preferences",exact:true}).first().click();
      await page.getByRole("dialog",{name:"Basket preferences",exact:true}).getByLabel("Delivery day",{exact:true}).waitFor();
      await screen("basket-edit");
      await close("Basket preferences");

      await page.goto("/market");
      await page.getByRole("button",{name:"View Small Onion",exact:true}).first().click();
      const produceTrace = page.getByRole("dialog",{name:"Crop traceability",exact:true});
      const produceQr = produceTrace.getByRole("img",{name:"Batch QR code",exact:true});
      await produceQr.waitFor();
      const produceLink = produceTrace.getByRole("link",{name:"Open trace",exact:true});
      const produceUrl = await produceLink.getAttribute("href");
      assert(produceUrl && produceUrl.startsWith("/trace/LISTING-"));
      await verifyQr(produceQr,new URL(produceUrl,baseURL).toString());
      await produceLink.click();
      await page.getByRole("heading",{name:"Rupee split",exact:true}).waitFor();
      if (produceUrl!=="/trace/LISTING-demo-shallots") await page.goto("/trace/LISTING-demo-shallots");
      await page.getByText(/Grade A · \d+\/100/).waitFor();
      await screen("listing-trace");
      await page.goto("/orders");
      const order = page.locator(".order-card").first();
      const code = await order.getByRole("heading",{level:3}).innerText();
      await order.getByRole("button",{name:"Receipt",exact:true}).click();
      const receipt = page.getByRole("dialog",{name:"Receipt",exact:true});
      await receipt.getByRole("heading",{name:"Farm-direct receipt",exact:true}).waitFor();
      await screen("receipt");
      await receipt.getByRole("button",{name:"Print receipt",exact:true}).click();
      assert.equal(await page.locator("html").getAttribute("data-receipt-print"),"called");
      await page.emulateMedia({media:"print"});
      assert(await page.locator(".receipt-sheet").isVisible());
      assert(!(await receipt.getByRole("button",{name:"Print receipt",exact:true}).isVisible()));
      if (output && width===1440) await page.pdf({path:join(output,"receipt-print.pdf"),format:"A4",printBackground:true});
      await page.emulateMedia({media:"screen"});
      await close("Receipt");
      await order.getByRole("button",{name:"Batch trace",exact:true}).click();
      const trace = page.getByRole("dialog",{name:"Batch traceability",exact:true});
      const qr = trace.getByRole("img",{name:"Batch QR code",exact:true});
      await qr.waitFor();
      await verifyQr(qr,new URL("/trace/"+code,baseURL).toString());
      await trace.getByRole("link",{name:"Open trace",exact:true}).click();
      await page.getByRole("heading",{name:"Pooled logistics",exact:true}).waitFor();
      await screen("batch-trace");

      await login(page,"Bulk Buyer","/b2b");
      const onion = page.getByRole("row").filter({hasText:"Small Onion"}).first();
      await onion.getByRole("button",{name:"Inquiry",exact:true}).click();
      const chat = page.getByRole("dialog",{name:"Lot inquiry",exact:true});
      await chat.getByText("ஆம், காலை 5 மணிக்குத் தயாராக இருக்கும்.",{exact:true}).waitFor();
      await chat.getByRole("button",{name:"Crate packaging included?",exact:true}).click();
      assert.equal(await chat.locator("textarea").inputValue(),"Crate packaging included?");
      await screen("inquiry");
      await close("Lot inquiry");

      await login(page,"Logistics","/logistics");
      await page.getByRole("button",{name:"Batch QR",exact:true}).first().click();
      const manifest = page.getByRole("dialog",{name:"Batch QR",exact:true});
      const logisticsQr = manifest.getByRole("img",{name:"Batch QR code",exact:true});
      await logisticsQr.waitFor();
      const manifestUrl = await manifest.getByRole("link",{name:"Open trace",exact:true}).getAttribute("href");
      assert(manifestUrl);
      await verifyQr(logisticsQr,new URL(manifestUrl,baseURL).toString());
      await close("Batch QR");
      assert.deepEqual(errors,[],"Runtime errors at "+width+" px");
      await context.close();
      console.log("Phase 2 browser checks passed at "+width+" px");

      async function close(title:string) {
        await page.getByRole("dialog",{name:title,exact:true}).getByRole("button",{name:"Close",exact:true}).click();
      }
      async function screen(name:string) {
        const images = await page.evaluate(async ()=>{
          await document.fonts.ready;
          await Promise.all(Array.from(document.images).map(async image=>{
            image.loading="eager";
            try {await image.decode();} catch {}
          }));
          return {broken:Array.from(document.images).filter(image=>image.complete&&!image.naturalWidth).map(image=>image.src),
            overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
        });
        assert.deepEqual(images.broken,[],name+" broken images");
        assert(images.overflow<=1,name+" overflows at "+width+" by "+images.overflow);
        if (output) await page.screenshot({path:join(output,name+"-"+width+".png"),animations:"disabled"});
      }
    }
  } finally {
    await browser.close();
  }
}
async function login(page:Page,demo:string,workspace:string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByText("Demo accounts",{exact:true}).click();
  const role = page.getByRole("button",{name:demo,exact:true});
  const identifier = page.getByRole("textbox",{name:"Email or phone",exact:true});
  for (let attempt=0;attempt<3;attempt++) {
    await role.click();
    if ((await identifier.inputValue()).endsWith("@uzhavar.demo")) break;
  }
  assert((await identifier.inputValue()).endsWith("@uzhavar.demo"),"Demo account was not populated for "+demo);
  const signedIn = page.waitForResponse(response=>response.url().endsWith("/api/auth/login") && response.request().method()==="POST",{timeout:20000});
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  const response = await signedIn;
  assert.equal(response.status(),200,"Demo sign-in returned "+response.status()+" for "+demo);
  await page.waitForURL("**"+workspace,{waitUntil:"domcontentloaded",timeout:20000});
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
