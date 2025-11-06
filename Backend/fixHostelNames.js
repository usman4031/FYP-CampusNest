#!/usr/bin/env node

const mongoose = require('mongoose');
const Chat = require('./src/models/chat.model');
const { Hostel } = require('./src/models/hostel.model');
const { migrateChats } = require('./src/utils/migrateChats');
require('dotenv').config();

const fixHostelNames = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    console.log('\n=== Step 1: Running Migration ===');
    await migrateChats();

    console.log('\n=== Step 2: Verifying All Chats ===');
    const allChats = await Chat.find({}).lean();
    console.log(`Total chats: ${allChats.length}`);

    const chatsWithHostelId = allChats.filter(chat => chat.hostelId);
    const chatsWithoutHostelId = allChats.filter(chat => !chat.hostelId);

    console.log(`Chats with hostelId: ${chatsWithHostelId.length}`);
    console.log(`Chats without hostelId: ${chatsWithoutHostelId.length}`);

    if (chatsWithoutHostelId.length > 0) {
      console.log('\n=== Step 3: Manual Fix for Remaining Chats ===');
      let fixedCount = 0;
      
      for (const chat of chatsWithoutHostelId) {
        try {
          const roomIdParts = chat.roomId.split('_');
          if (roomIdParts.length === 2) {
            const ownerId = roomIdParts[1];
            const hostel = await Hostel.findOne({ ownerId }).select('_id name');
            
            if (hostel) {
              await Chat.updateOne(
                { _id: chat._id },
                { $set: { hostelId: hostel._id } }
              );
              console.log(`Fixed chat ${chat.roomId} with hostel: ${hostel.name}`);
              fixedCount++;
            } else {
              console.log(`No hostel found for chat ${chat.roomId} (ownerId: ${ownerId})`);
            }
          }
        } catch (error) {
          console.error(`Error fixing chat ${chat.roomId}:`, error.message);
        }
      }
      
      console.log(`\nFixed ${fixedCount} additional chats`);
    }

    console.log('\n=== Step 4: Final Verification ===');
    const finalChats = await Chat.find({}).lean();
    const finalChatsWithHostelId = finalChats.filter(chat => chat.hostelId);
    
    console.log(`Final count - Chats with hostelId: ${finalChatsWithHostelId.length}/${finalChats.length}`);
    
    if (finalChatsWithHostelId.length === finalChats.length) {
      console.log('✅ All chats now have hostelId!');
    } else {
      console.log('⚠️  Some chats still missing hostelId');
    }

    console.log('\n=== Step 5: Sample Data Check ===');
    const sampleChats = await Chat.find({}).limit(5).populate('hostelId', 'name').lean();
    console.log('Sample chats:');
    sampleChats.forEach(chat => {
      console.log(`  ${chat.roomId}: ${chat.hostelId?.name || 'No hostel'}`);
    });

  } catch (error) {
    console.error('Fix failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
};

// Run fix if this file is executed directly
if (require.main === module) {
  fixHostelNames();
}

module.exports = { fixHostelNames }; 