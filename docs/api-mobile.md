# API do AssistCar para o aplicativo

Base: o endereço publicado do site, com HTTPS (ex.: `https://seu-dominio`). Corpo e respostas em JSON.

## Autenticação

```http
POST /api/auth/login
{ "email": "...", "password": "...", "client": "app" }
```

Resposta: `{ "user": { "id", "name", "email", "phone", "role" }, "token": "..." }`

- Guarde o `token` com `expo-secure-store`.
- Envie em todas as rotas protegidas: `Authorization: Bearer <token>`.
- O token vale 30 dias. Ao receber **401**, apague-o e volte ao login.
- Para sair: remova o token de notificação (`DELETE /api/push-tokens`) e depois apague o token do aparelho.
- `role` define a interface: `USER` (cliente) ou `WORKER` (provedor).

Cadastro: `POST /api/auth/register` com `{ name, email, phone, password, role }`. O telefone usa o formato `(11) 91234-5678`.

## Erros

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "texto para o usuário", "details": [] } }
```

## Rotas comuns

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| GET | `/api/auth/me` | | `{ user }`, com `photo` |
| PUT | `/api/profile/photo` | `{ photo }` JPEG em data URL, até 200.000 caracteres | `{ ok }` |
| DELETE | `/api/profile/photo` | | `{ ok }` |
| POST | `/api/push-tokens` | `{ token, platform: "ios" \| "android" }` | `{ ok }` |
| DELETE | `/api/push-tokens` | `{ token }` | `{ ok }` |
| GET | `/api/service-types` | | `{ data, total, page, limit, totalPages }` |

Preços são inteiros em centavos.

## Cliente

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| GET | `/api/vehicles` | | `{ data }` |
| POST | `/api/vehicles` | `{ marca, modelo, ano, placa, cor }`, todos texto | `{ vehicle }` |
| DELETE | `/api/vehicles/{id}` | | `{ id }` |
| POST | `/api/historico` | `{ serviceTypeId, vehicleId, endereco, latitude, longitude }`. `vehicleId` só é exigido se o serviço tiver `requiresVehicle: true` | `{ historico }` |
| GET | `/api/historico` | | `{ data }`, até 50 pedidos |
| GET | `/api/historico/{id}` | | `{ pedido, provedor }` |
| PATCH | `/api/historico/{id}` | `{ latitude, longitude }` ou `{ status: "CANCELADO" }` | `{ ok }` |

`status`: `PENDENTE`, `ACEITO`, `CONCLUIDO`, `CANCELADO`. `provedor` só vem preenchido quando o status é `ACEITO`, e `provedor.posicao` é `null` se tiver mais de 60 segundos.

## Provedor

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| GET | `/api/provider` | | `{ company }`, com `services` |
| PUT | `/api/provider` | `{ nome, documento, telefone, endereco, descricao }` | `{ company }` |
| POST | `/api/provider/services` | `{ nome, icone, descricao, preco }` | `{ service }` |
| DELETE | `/api/provider/services/{id}` | | `{ id }` |
| PUT | `/api/provider/location` | `{ online: true, latitude, longitude }` ou `{ online: false }` | `{ online }` |
| GET | `/api/provider/orders` | | `{ ativo, pendentes }` |
| PATCH | `/api/provider/orders/{id}` | `{ action: "aceitar" \| "concluir" \| "desistir" }` | `{ ok }` |

Os pedidos só aparecem e só podem ser aceitos com a posição enviada há menos de 60 segundos.

## Localização

- Provedor online: envie a posição a cada 5 segundos com o app aberto. Em segundo plano, envie sempre que o sistema permitir.
- Cliente com pedido aberto: envie a posição a cada 5 segundos e consulte o pedido a cada 4.

## Notificações

Registre o token da Expo (`ExponentPushToken[...]`) após o login. No Android, crie o canal `default` no app.

| `data.type` | Quem recebe | Quando |
| --- | --- | --- |
| `NEW_ORDER` | Provedores online, livres, com o serviço, em até 50 km e posição de até 15 minutos | Novo pedido ou desistência |
| `ORDER_ACCEPTED` | Cliente | Pedido aceito |
| `ORDER_COMPLETED` | Cliente | Atendimento concluído |
| `ORDER_RELEASED` | Cliente | Provedor desistiu |
| `ORDER_CANCELLED` | Provedor | Cliente cancelou um pedido aceito |

Toda notificação traz `data.orderId`. Ao tocar em `NEW_ORDER`, envie a posição atual antes de listar os pedidos.

Utilitários que podem ser copiados para o app, sem dependências: `lib/masks.ts` e `lib/geo.ts`.
