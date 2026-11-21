import { clientDetailSlots } from '@/features/clients';
import { ClientOrders } from './components/client-orders';

clientDetailSlots.push(ClientOrders);

export {
  type OrderFormData,
  orderFormSource,
  useOnlineOrderFormData,
} from './order-form-data';
export { orderOutbox } from './outbox-slot';
export { ordersBareRoutes, ordersShellRoutes } from './routes';
export { ordersListSlots } from './slots';
