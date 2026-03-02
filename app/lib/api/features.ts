export interface Feature {
  id: string;
  name: string;
  description: string;
  viewed: boolean;
  releaseDate: string;
}

const defaultFeatures: Feature[] = [
  {
    id: 'feature-1',
    name: 'Dark Mode',
    description: 'Enable dark mode for better night viewing',
    viewed: false,
    releaseDate: '2024-03-15',
  },
  {
    id: 'feature-2',
    name: 'Tab Management',
    description: 'Customize your tab layout',
    viewed: false,
    releaseDate: '2024-03-20',
  },
];

const featureFlagsMap = new Map<string, Feature>(defaultFeatures.map((f) => [f.id, { ...f }]));

export const getFeatureFlags = async (): Promise<Feature[]> => {
  return Array.from(featureFlagsMap.values());
};

export const markFeatureViewed = async (featureId: string): Promise<void> => {
  const feature = featureFlagsMap.get(featureId);

  if (feature) {
    featureFlagsMap.set(featureId, { ...feature, viewed: true });
  }
};
