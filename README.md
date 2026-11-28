# Avisos & Notas

Bloco de notas para Android com notas e avisos (lembretes com notificação).

## Recursos
- Notas e avisos ilimitados, com título, texto e cor
- Avisos com data/hora, repetição (diária ou semanal) e notificação no celular
- Marcar aviso como concluído, fixar itens no topo, busca e filtros
- Tema claro/escuro automático; dados salvos no próprio aparelho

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
