# Rehash Compozer

Rehash Compozer, React + Vite uygulamalarında görsel bir DOM öğesini kaynak kod konumu ve kullanıcı
feedback'i ile bağlayan deneysel bir geliştirici aracıdır.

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

## Entegrasyon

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
olarak yalnızca Vite development server çalışırken aktiftir. Paket React ve React DOM 18 veya daha
yeni bir sürümü zorunlu peer dependency olarak tanımlar.

## Mimari

1. Vite `transform` hook'u Babel AST üzerinden gerçek DOM'a dönüşen küçük harfli JSX etiketlerine
   `data-compozer-*` nitelikleri ekler.
2. Runtime, `<body>` başına `<rehash-compozer>` host'unu ekler ve açık bir Shadow Root oluşturur.
   Tailwind CSS 4 ve shadcn/ui stilleri bu root içine gömüldüğü için uygulama CSS'ine sızmaz.
3. React overlay, inspect modu açıkken pointer altındaki en yakın enstrümante DOM öğesini highlight
   eder ve kaynak tooltip'ini gösterir. Form yalnızca öğeye tıklanınca açılır.
4. Feedback, sayfa ve öğe snapshot'ıyla beraber önce `localStorage` içinde bekletilir.
5. Submit, development server'daki `POST /__compozer/feedback` endpoint'ine batch gönderir.
6. Vite middleware feedback'leri ID bazında birleştirip `.compozer/feedback.json` dosyasına yazar.
7. “Kodda aç” aksiyonu doğrulanmış proje içi yolu `vscode://file/...` URI'sine çevirir.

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
  },
})
```

Extension feedback'i kaynak konumu içeren hazır bir agent prompt'una dönüştürür. Ayarlarda
`compozer.adapter.agentCommand` verilirse `{ prompt, feedback, project }` payload'ı ilgili VS Code
command'ına iletilir; verilmezse prompt extension kuyruğunda tutulur. VS Code'da `F5` ile
**Run Rehash Compozer VS Code Adapter** launch yapılandırması başlatılabilir.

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
