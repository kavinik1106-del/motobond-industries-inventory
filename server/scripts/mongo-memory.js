const { MongoMemoryReplSet } = require('mongodb-memory-server');

const start = async () => {
  const mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{
      port: 27017,
      dbName: 'motobond_inventory'
    }]
  });

  console.log(`MongoDB memory server running at ${mongo.getUri()}`);

  const stop = async () => {
    await mongo.stop();
    process.exit(0);
  };

  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
};

start().catch((error) => {
  console.error('Failed to start MongoDB memory server:', error);
  process.exit(1);
});
