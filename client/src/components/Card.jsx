export default function Card({ children, className = '', as: Component = 'div', ...props }) {
  return <Component className={`card ${className}`} {...props}>{children}</Component>;
}
