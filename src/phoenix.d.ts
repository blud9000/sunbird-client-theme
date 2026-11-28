declare namespace Phoenix {
   interface Manifest {
      description: string;
      version: string;
      author: string;
   }
}

declare const phoenix: {
   log: {
      info(message: string): void;
      warn(message: string): void;
   };
   themes?: {
      supported(): boolean;
      setCss(css: string): boolean;
   };
   settings: {
      define<T extends Record<string, unknown>>(schema: T): { [K in keyof T]: string };
   };
};
