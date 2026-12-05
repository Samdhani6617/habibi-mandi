import { motion, useReducedMotion } from "framer-motion";

export function Reveal({ children, delay = 0, y = 22, className = "" }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.52, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function PageTransition({ children }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function DishSkeletonGrid({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-[#1A1A1A] border border-white/10 overflow-hidden animate-pulse"
        >
          <div className="h-48 bg-white/5" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-3/4 bg-white/10 rounded" />
            <div className="h-3 w-full bg-white/5 rounded" />
            <div className="h-3 w-2/3 bg-white/5 rounded" />
            <div className="flex gap-2 pt-2">
              <div className="h-7 w-16 bg-white/10 rounded-full" />
              <div className="h-7 w-20 bg-white/10 rounded-full" />
            </div>
            <div className="h-10 w-full bg-white/10 rounded-xl mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}
