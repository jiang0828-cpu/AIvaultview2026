import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PrecisionBriefSpace } from '../src/PrecisionBriefSpace';
import type { Content } from '../src/types';
import '../src/styles.css';

const project = { id: 213, title: '行业简报｜精准医疗', createdAt: '2026-11-12', updatedAt: '2026-11-18', description: '', children: [] } as unknown as Content;
createRoot(document.getElementById('qa-root')!).render(
  <BrowserRouter><PrecisionBriefSpace project={project} onBack={() => {}} /></BrowserRouter>,
);
