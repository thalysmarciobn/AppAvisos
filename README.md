# Avisos & Notas

Bloco de notas para Android com avisos e notas.

## Recursos
- Avisos e notas ilimitados, com título, texto e cor
- Data de criação em cada item
- Fixar itens no topo, busca e filtros (Tudo / Avisos / Notas)
- Visual "liquid glass" em tons pastel
- Sincroniza entre vários celulares direto no MongoDB Atlas (sem servidor intermediário)
- Cada item mostra quem publicou e de qual aparelho
- Notificação quando outro celular publica algo (checagem a cada ~15 min com o app fechado)

## Configuração
Crie `.env.local` (fora do git) com a senha do usuário `thalys` do Atlas:
```
MONGO_PASSWORD='...'
```
O app fala o protocolo do MongoDB direto por TLS (`src/lib/mongo/`), grava no banco `appavisos`,
coleção `items`, e usa o relógio do servidor (`serverAt`) para sincronizar.

## Rodar no celular (desenvolvimento)
1. Instale o app **Expo Go** no Android (Play Store).
2. `npm install --legacy-peer-deps`
3. `npx expo start` e escaneie o QR code com o Expo Go.

## Gerar APK
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```
O link para baixar o `.apk` aparece ao final do build.
