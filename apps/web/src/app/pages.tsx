import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';

const Message = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <Empty className="border">
    <EmptyHeader>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{description}</EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <Button asChild variant="outline">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </EmptyContent>
  </Empty>
);

export const NotFoundPage = () => (
  <Message
    title="Página não encontrada"
    description="O endereço não existe ou foi removido."
  />
);

export const ForbiddenPage = () => (
  <Message
    title="Sem permissão"
    description="Seu papel não tem acesso a esta tela."
  />
);
