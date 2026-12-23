import { createApp } from './presentation/app';

const port = Number(process.env.PORT ?? 3333);

createApp().listen(port, () => {
  console.log(`API ouvindo na porta ${port}`);
});
