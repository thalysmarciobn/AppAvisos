# Avisos & Notas

Bloco de notas para Android com avisos e notas.

## Recursos
- Avisos e notas ilimitados, com título, texto e cor
- Data de criação em cada item
- Fixar itens no topo, busca e filtros (Tudo / Avisos / Notas)
- Visual "liquid glass" em tons pastel; dados salvos no próprio aparelho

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
