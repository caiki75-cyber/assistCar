/**
 * Busca de pedidos que um provedor pode atender.
 */

import type { Company, Historico, ProviderService } from "@/app/generated/prisma/client";
import { prisma } from "@/src/lib/prisma";
import { distanceMeters, isFresh, SEARCH_RADIUS_METERS, toLatLng } from "@/lib/geo";

/** Pedidos pendentes expiram da lista depois de 2 horas. */
const ORDER_TTL_MS = 2 * 60 * 60 * 1000;

/**
 * Para notificar, aceita posições de até 15 minutos: em segundo plano o
 * celular envia menos. Ao abrir o app, o provedor atualiza a posição.
 */
const NOTIFY_LOCATION_MS = 15 * 60 * 1000;

/** Provedores livres, online, que oferecem o serviço e estão no raio de busca. */
export async function findProvidersToNotify(pedido: Historico, excludeCompanyId?: string) {
  const cliente = toLatLng(pedido.latitude, pedido.longitude);
  if (!cliente) return [];

  const companies = await prisma.company.findMany({
    where: {
      id: excludeCompanyId ? { not: excludeCompanyId } : undefined,
      online: true,
      locationAt: { gte: new Date(Date.now() - NOTIFY_LOCATION_MS) },
      services: { some: { nome: { equals: pedido.servico, mode: "insensitive" } } },
      pedidos: { none: { status: "ACEITO" } },
    },
  });

  return companies.flatMap((company) => {
    const posicao = toLatLng(company.latitude, company.longitude);
    if (!posicao) return [];
    const distancia = distanceMeters(posicao, cliente);
    return distancia <= SEARCH_RADIUS_METERS ? [{ userId: company.userId, distancia }] : [];
  });
}

/**
 * Pedidos pendentes dos serviços da empresa, dentro do raio de busca,
 * do mais próximo ao mais distante. Vazio se o provedor estiver offline.
 */
export async function findNearbyOrders(company: Company & { services: ProviderService[] }) {
  const posicao = toLatLng(company.latitude, company.longitude);
  if (!company.online || !posicao || !isFresh(company.locationAt)) return [];
  if (company.services.length === 0) return [];

  const pedidos = await prisma.historico.findMany({
    where: {
      status: "PENDENTE",
      createdAt: { gte: new Date(Date.now() - ORDER_TTL_MS) },
      servico: { in: company.services.map((s) => s.nome), mode: "insensitive" },
    },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  return pedidos
    .flatMap((pedido) => {
      const cliente = toLatLng(pedido.latitude, pedido.longitude);
      if (!cliente) return [];
      const distancia = distanceMeters(posicao, cliente);
      return distancia <= SEARCH_RADIUS_METERS ? [{ pedido, distancia }] : [];
    })
    .sort((a, b) => a.distancia - b.distancia);
}
