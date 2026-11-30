import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { demos } from "../src/lib/catalog";

const baseURL = process.env.UZHAVAR_BASE_URL??"http://localhost:3000";
const output = process.env.UZHAVAR_SCREENSHOT_DIR;
const pages = [
  {path:"/farmer",heading:"Farm overview",visible:"Harvest inventory",role:0},
  {path:"/market",heading:"Marketplace",visible:"Fresh from the farm",role:1},
  {path:"/market/group-buy",heading:"Group buys",visible:"Palavakkam / OMR",role:1},
  {path:"/orders",heading:"Orders",visible:"Batch trace",role:1},
  {path:"/b2b",heading:"Bulk market",visible:"Bulk bidding",role:2},
  {path:"/logistics",heading:"Dispatch",visible:"Pooled weight",role:3},
];

async function verify() {
  if (output) await mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.UZHAVAR_BROWSER_PATH});
  try {
    for (const width of [1440,768,390]) {
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      const page = await context.newPage();
      const errors:string[] = [];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto("/login");
      await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
      await inspect("login");
      await page.getByRole("link",{name:"Create account"}).click();
      await page.getByRole("heading",{name:"Create your account",exact:true}).waitFor();
      await inspect("register");
      let viewer = -1;
      for (const screen of pages) {
        if (viewer!==screen.role) {
          await context.clearCookies();
          await page.goto("/login");
          await page.getByText("Demo accounts",{exact:true}).click();
          await page.getByRole("button",{name:demos[screen.role].label,exact:true}).click();
          await page.getByRole("button",{name:"Sign in",exact:true}).click();
          await page.waitForURL("**"+screen.path);
          viewer=screen.role;
        } else {
          await page.goto(screen.path);
        }
        await page.getByRole("heading",{name:screen.heading,exact:true}).waitFor();
        await page.getByText(screen.visible,{exact:true}).first().waitFor();
        if (screen.path==="/farmer") {
          await page.getByText("Wallet balance",{exact:true}).waitFor();
          await page.getByText("Wholesale/kg",{exact:true}).locator("xpath=ancestor::table").locator("tbody tr").first().waitFor();
        }
        await inspect(screen.path.slice(1).replaceAll("/","-"));
        if (screen.path==="/market") {
          await page.getByRole("button",{name:"Cart · 0",exact:true}).waitFor();
          await page.getByRole("button",{name:"Add",exact:true}).first().click();
          await page.getByRole("button",{name:"Cart · 1",exact:true}).click();
          const dialog = page.getByRole("dialog",{name:"Your basket"});
          await dialog.getByRole("button",{name:"Pay via UPI Escrow"}).waitFor();
          await dialog.getByRole("button",{name:"Close"}).click();
          if (width===390) {
            await page.getByRole("button",{name:"Open navigation"}).click();
            await page.getByRole("link",{name:"Group buys",exact:true}).waitFor();
            await page.getByRole("button",{name:"Close navigation",exact:true}).last().click();
          }
        }
      }
      assert.deepEqual(errors,[],"Browser runtime errors at "+width+" px");
      await context.close();
      console.log("Passed browser checks at "+width+" px");

      async function inspect(name:string) {
        await page.evaluate(async ()=>{
          await document.fonts.ready;
          await Promise.all(Array.from(document.images).map(async image=>{
            image.loading="eager";
            try {await image.decode();} catch {}
          }));
        });
        const layout = await page.evaluate(()=>{
          const root = document.documentElement;
          const broken = Array.from(document.images).filter(image=>image.complete && !image.naturalWidth).map(image=>image.getAttribute("src"));
          const horizontal = root.scrollWidth-root.clientWidth;
          return {broken,horizontal};
        });
        assert.deepEqual(layout.broken,[],name+" broken images");
        assert(layout.horizontal<=1,name+" overflows at "+width+" px by "+layout.horizontal+" px");
        if (output) await page.screenshot({path:join(output,name+"-"+width+".png"),animations:"disabled"});
      }
    }
  } finally {
    await browser.close();
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
