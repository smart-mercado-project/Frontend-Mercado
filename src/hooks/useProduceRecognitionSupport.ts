import { useEffect, useState } from 'react';

import {
  modelStore,
  readProduceItems,
  updateProduceModel,
} from '@/services/device/produceModel';
import {
  loadedProduceModel,
  prepareProduceRecognition,
} from '@/services/device/produceRecognizer';
import {
  produceRecognitionSupport,
  type ProduceRecognitionSupport,
} from '@/services/device/produceSupport';
import type { ProduceItem } from '@/services/domains/produce';

export type ProduceRecognition = {
  support: ProduceRecognitionSupport;
  /** The model is in memory: photos are recognized from now on. */
  ready: boolean;
  /** The model's "not found" class and preselection threshold, once ready. */
  notFoundLabel?: string;
  preselect?: number;
  /** The produce list kept on the device, to name and price what was seen. */
  produceItems: ProduceItem[];
};

/**
 * Whether photos are recognized on this device, and what the decision needs
 * to use the answer. Opening the screen loads the model in the background and
 * checks for a newer one; neither ever blocks the screen or Ler. Without the
 * native module, with the flag off, or before the first download, Ler simply
 * reads codes, labels and signs.
 */
export function useProduceRecognitionSupport(): ProduceRecognition {
  const support = produceRecognitionSupport();
  const [model, setModel] = useState(loadedProduceModel);
  const [produceItems, setProduceItems] = useState<ProduceItem[]>([]);

  useEffect(() => {
    if (!support.available) return;

    let active = true;
    const refresh = () => {
      if (!active) return;
      setModel(loadedProduceModel());
      setProduceItems(readProduceItems(modelStore()));
    };

    refresh();
    void prepareProduceRecognition().then(refresh);
    void updateProduceModel().then(prepareProduceRecognition).then(refresh);

    return () => {
      active = false;
    };
  }, [support.available]);

  return {
    support,
    ready: model !== null,
    notFoundLabel: model?.notFoundLabel,
    preselect: model?.thresholds.preselect,
    produceItems,
  };
}
