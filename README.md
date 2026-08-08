# Rehash Compozer

Rehash Compozer, React ve Solid + Vite uygulamalarında görsel bir DOM öğesini kaynak kod konumu ve
kullanıcı feedback'i ile bağlayan deneysel bir geliştirici aracıdır. Overlay React ile yazılmıştır
ama React/ReactDOM dahil statik runtime olarak paketlendiği için host framework'ten bağımsızdır.

## Hızlı başlangıç

```bash
pnpm install
pnpm build
pnpm dev
```

Tarayıcıda sağ alttaki **Feedback** düğmesini kullanın. Bir öğeye tıklayın, feedback'i kaydedin ve
**Submit** ile `example/react-vite/.compozer/feedback.json` dosyasına gönderin. Klavye kısayolu
`mod+shift+c` olarak ayarlıdır. Bu değer hem `Command+Shift+C` hem de `Ctrl+Shift+C`
kombinasyonunu kabul eder. Kombinasyon bazı tarayıcılarda DevTools tarafından yakalandığı için sabit
düğme her zaman kullanılabilir.

## Dokümantasyon

İki sayfalık Docusaurus sitesi `website` workspace'i içindedir:

```bash
pnpm docs:dev
pnpm docs:build
```

İlk komut yerel dokümantasyon sunucusunu açar. İkinci komut GitHub Pages'e gönderilecek statik
çıktıyı `website/build` altında üretir. `.github/workflows/docs-pages.yml`, `main` branch'ine yapılan
ilgili push'larda bu çıktıyı GitHub Pages'e otomatik olarak deploy eder.

## React entegrasyonu

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { compozer } from "@rehash/compozer/vite";

export default defineConfig({
  plugins: [
    compozer({
      project: "my-react-app",
      outputFile: ".compozer/feedback.json",
      shortcut: "mod+shift+c",
    }),
    react(),
  ],
});
```

`compozer()` orijinal JSX'i görmesi için `react()` eklentisinden önce yer almalıdır. Varsayılan
olarak yalnızca Vite development server çalışırken aktiftir.

## Solid entegrasyonu

```ts
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { compozer } from "@rehash/compozer/vite";

export default defineConfig({
  plugins: [compozer({ project: "my-solid-app" }), solid()],
});
```

Plugin, React ve Solid Vite pluginlerini otomatik algılar. Gerekirse `framework: "react"` veya
`framework: "solid"` ile açıkça seçilebilir.

## Framework bağımsız runtime

`dist/standalone.js` ve `dist/standalone.global.js`, React ve ReactDOM'u kendi içinde taşır. Bu
yüzden Svelte, Vue, Solid veya vanilla JavaScript uygulaması yalnızca normal bir fonksiyon çağırır:

```html
<script src="https://unpkg.com/@rehash/compozer@latest/dist/standalone.global.js"></script>
<script>
  const unmount = RehashCompozer.mountCompozer();
</script>
```

Bu çağrı UI'yi her uygulamadan izole bir Shadow Root içine mount eder. Ancak kaynak dosyayı bulmak
runtime'ın tek başına çözebileceği bir problem değildir: compiler'ın DOM'a `data-compozer-id`
yazması ve ID'nin kaynak konumunu çözen manifest endpoint'inin bulunması gerekir. React ve Solid JSX
için Vite plugin bu iki işi birlikte yapar. CDN ile manuel mount kullanırken çift mount'u önlemek için
`compozer({ autoMount: false })` seçilir.

## Mimari

1. Vite `transform` hook'u React veya Solid compiler'ından önce çalışır ve gerçek DOM'a dönüşen küçük
   harfli JSX etiketlerine kararlı bir `data-compozer-id` ekler.
2. Dosya, satır, sütun, component ve framework bilgisi DOM'a taşınmaz; Vite server'daki version 1
   manifest içinde tutulur ve `GET /__compozer/manifest` ile runtime'a verilir.
3. Runtime, `<body>` başına `<rehash-compozer>` host'unu ekler ve açık bir Shadow Root oluşturur.
   Tailwind CSS 4 ve shadcn/ui stilleri bu root içine gömüldüğü için uygulama CSS'ine sızmaz.
4. React overlay, inspect modu açıkken pointer altındaki en yakın enstrümante DOM öğesini highlight
   eder ve kaynak tooltip'ini gösterir. Form yalnızca öğeye tıklanınca açılır.
5. Feedback, sayfa ve öğe snapshot'ıyla beraber önce `localStorage` içinde bekletilir.
6. Submit, development server'daki `POST /__compozer/feedback` endpoint'ine batch gönderir.
7. Vite middleware feedback'leri ID bazında birleştirip `.compozer/feedback.json` dosyasına yazar.
8. “Kodda aç” aksiyonu doğrulanmış proje içi yolu `vscode://file/...` URI'sine çevirir.

## VS Code adapter köprüsü

`packages/vscode-adapter` içinde desktop VS Code Extension Host üzerinde çalışan bir boilerplate
bulunur. Receiver yalnızca `127.0.0.1:47321` adresini dinler. Vite development server, browser'dan
aldığı feedback'i önce yerel JSON dosyasına yazar ve daha sonra bu receiver'a forward eder:

```ts
compozer({
  project: "my-react-app",
  adapter: {
    url: "http://127.0.0.1:47321/compozer/feedback",
    token: process.env.COMPOZER_ADAPTER_TOKEN,
    action: "generate",
  },
})
```

Extension feedback'i kaynak konumu içeren hazır bir agent prompt'una dönüştürür. Varsayılan provider
VS Code Copilot Chat'tir; yeni bir Agent conversation açılır ve prompt otomatik gönderilir. Ayarlarda
`compozer.adapter.agentCommand` verilirse Copilot yerine `{ prompt, feedback, project }` payload'ı
ilgili VS Code command'ına iletilir. VS Code'da `F5` ile **Run Rehash Compozer VS Code Adapter**
launch yapılandırması başlatılabilir. Overlay'deki **Temizle** tarayıcı, JSON dosyası ve adapter
kuyruğunu birlikte sıfırlar.

## npm sürümleme ve yayınlama

Core paket npm üzerinde `@rehash/compozer` adıyla public yayınlanacak şekilde yapılandırılmıştır.

```bash
pnpm changeset
pnpm version-packages
pnpm --filter @rehash/compozer pack:check
pnpm release
```

`pnpm changeset` semantik sürüm değişikliğini kaydeder, `pnpm version-packages` paket sürümünü ve
changelog'u üretir. Yerel `pnpm release` test/build sonrasında public npm publish çalıştırır.
Doğrudan yayınlamak isterseniz `packages/compozer` dizininde `npm publish` komutu da aynı test ve
build lifecycle'ını çalıştırır. Alternatif olarak
bir GitHub Release yayınlandığında `.github/workflows/npm-publish.yml`, `NPM_TOKEN` repository
secret'ını kullanarak provenance bilgili yayını otomatik gerçekleştirir. İlk yayından önce npm'de
`rehash` scope'una yayın yetkisi bulunmalıdır.

## Veri modeli ve MCP yönü

Her kayıt `message`, `source.file`, `source.line`, `source.column`, `source.component`, sayfa URL'i,
DOM selector ve kısa metin snapshot'ı içerir. Bu JSON dosyası bir sonraki aşamada read/list/update
araçları sunan bir MCP server için doğrudan girdi olabilir. Ajan tarafında kayıt kimliği korunmalı;
önerilen yaşam döngüsü `open -> in_progress -> resolved -> verified` şeklindedir.

Bu MVP JSON dosyası kullanır. Çok kullanıcılı ya da eşzamanlı stage kullanımı için storage katmanı
SQLite/Postgres adapter'ına, endpoint ise kimlik doğrulamalı ayrı bir servise taşınmalıdır.

## Sınırlar

- Kaynak bilgisi yalnızca gerçek DOM'a dönüşen intrinsic JSX öğelerine eklenir. Custom component
  prop'larının DOM'a forward edilmesine güvenilmez.
- Portal, iframe ve Shadow DOM için ayrı root dinleyicileri gerekir.
- CSS selector ve text snapshot ajanlara bağlam verir ama kararlı bir test kimliği değildir.
- Vite endpoint'leri dosya yolu ve editör açma yeteneği sunduğundan internete açık, güvenilmeyen
  ortamlarda authentication olmadan kullanılmamalıdır.
