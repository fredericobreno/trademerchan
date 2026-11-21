/**
 * Fixed ids for the dev/test seed, so the seed is idempotent and tests can
 * refer to the same records. Same personas as the prototype.
 */
const id = (group: number, n: number) =>
  `0195f0a0-${String(group).padStart(4, '0')}-7000-8000-${String(n).padStart(12, '0')}`;

export const SEED_PASSWORD = 'Senha123';

export const SEED = {
  id,
  tenants: { aurora: id(1, 1), boaSafra: id(1, 2), horizonte: id(1, 3) },
  platformUser: id(2, 1),
  groups: { capital: id(3, 1), interior: id(3, 2) },
  branches: {
    centro: id(4, 1),
    norte: id(4, 2),
    sobral: id(4, 3),
    juazeiro: id(4, 4),
    boaSafraSede: id(4, 21),
    horizonteSede: id(4, 31),
  },
  brands: {
    aurora: id(6, 1),
    belaVista: id(6, 2),
    sabor: id(6, 3),
    doceLar: id(6, 4),
    antiga: id(6, 5),
  },
  products: {
    arroz: id(7, 1),
    feijao: id(7, 2),
    acucar: id(7, 3),
    cafe: id(7, 4),
    oleo: id(7, 5),
    flocao: id(7, 6),
    macarrao: id(7, 7),
    leite: id(7, 8),
    doceDeLeite: id(7, 9),
    rapadura: id(7, 10),
  },
  clients: {
    saoJose: id(8, 1),
    bomPreco: id(8, 2),
    doisIrmaos: id(8, 3),
    fechado: id(8, 4),
    atacadao: id(8, 5),
  },
  reasons: { perda: id(10, 1), quebra: id(10, 2), ajuste: id(10, 3) },
  orders: {
    o1: id(11, 1),
    o2: id(11, 2),
    o3: id(11, 3),
    o4: id(11, 4),
    o5: id(11, 5),
    o6: id(11, 6),
    o7: id(11, 7),
  },
  notifications: { diegoNorte: id(9, 1), diegoCentro: id(9, 2) },
  users: {
    ana: id(5, 1),
    bruno: id(5, 2),
    carla: id(5, 3),
    diego: id(5, 4),
    eva: id(5, 5),
    fabio: id(5, 6),
    gabi: id(5, 7),
    hugo: id(5, 8),
    irene: id(5, 9),
    joao: id(5, 10),
  },
};
