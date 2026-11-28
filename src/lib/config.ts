import Constants from 'expo-constants';

/** Atlas Cluster1 (replica set atlas-gryo0t-shard-0), resolved from its SRV record. */
export const MONGO = {
  hosts: [
    'ac-7v9sq34-shard-00-00.0cy8tdl.mongodb.net:27017',
    'ac-7v9sq34-shard-00-01.0cy8tdl.mongodb.net:27017',
    'ac-7v9sq34-shard-00-02.0cy8tdl.mongodb.net:27017',
  ],
  user: 'thalys',
  password: (Constants.expoConfig?.extra?.mongoPassword as string | undefined) ?? '',
  db: 'appavisos',
};
