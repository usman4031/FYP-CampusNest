#!/usr/bin/env node

// Script to run the chat migration
const { migrateChats } = require('./src/utils/migrateChats');

console.log('Starting chat migration...');
console.log('This will update existing chats with hostelId based on roomId patterns.');

migrateChats()
  .then(() => {
    console.log('Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  }); 