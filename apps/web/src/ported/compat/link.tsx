import { Link as RouterLink, type LinkProps } from 'react-router-dom';

type CompatLinkProps = Omit<LinkProps, 'to'> & { href: string };

export default function Link({ href, ...props }: CompatLinkProps) {
  return <RouterLink to={href} {...props} />;
}
