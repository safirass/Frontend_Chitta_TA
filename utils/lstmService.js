import axios from 'axios';

// const LSTM_API_URL = 'https://lstm-minute-api-1060162947606.asia-southeast2.run.app';
const LSTM_API_URL = 'http://192.168.130.33:3000';
  
export const lstmService = {
  // Add single data point to buffer
  async addDataPoint(userId, heartRate, respiratoryRate) {
    try {
      const now = new Date();
      const timestamp = now.getFullYear() + '-' +
        String(now. getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + 'T' +
        String(now. getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');

      const response = await axios.post(
        `${LSTM_API_URL}/buffer/add`,
        {
          user_id: userId,
          data_point: {
            timestamp: timestamp,
            heart_rate: parseFloat(heartRate),
            respiration_rate: parseFloat(respiratoryRate)
          }
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        }
      );

      return response.data;
    } catch (error) {
      console. error('❌ Error adding data point:', error. response?.data || error.message);
      throw error;
    }
  },

  // Check buffer status
  async getBufferStatus(userId) {
    try {
      const response = await axios.get(
        `${LSTM_API_URL}/buffer/status/${userId}`,
        { timeout: 10000 }
      );

      return response.data;
    } catch (error) {
      console.error('❌ Error getting buffer status:', error. message);
      throw error;
    }
  },

  // Add multiple data points with delay - ✅ FIXED to capture predictions
  async addMultipleDataPoints(userId, hrValues, respValues) {
    try {
      console.log(`📤 Adding ${hrValues.length} data points to buffer...`);

      // Optimize for heavy workloads (Research Mode) using bulk insertion if points exceed 500
      if (hrValues && hrValues.length > 500) {
        console.log('⚡ Heavy workload detected! Sending data in bulk to /buffer/add_bulk...');
        const response = await axios.post(
          `${LSTM_API_URL}/buffer/add_bulk`,
          {
            user_id: userId,
            hr_values: hrValues,
            resp_values: respValues
          },
          {
            headers: { 'Content-Type': 'application/json' },
            timeout: 30000 // 30s timeout for heavy payloads
          }
        );
        console.log('✅ Bulk transfer complete!', response.data);
        return response.data;
      }

      const now = Date.now();
      let successCount = 0;
      let capturedPrediction = null;  // ✅ NEW: Store prediction here

      // Add points one by one with delays
      for (let i = 0; i < hrValues.length; i++) {
        // Calculate timestamp - going back in time from now
        const pointTime = new Date(now - (hrValues. length - i - 1) * 1000);
        
        // Format timestamp as YYYY-MM-DDTHH:MM:SS
        const year = pointTime.getFullYear();
        const month = String(pointTime.getMonth() + 1).padStart(2, '0');
        const date = String(pointTime.getDate()).padStart(2, '0');
        const hours = String(pointTime.getHours()).padStart(2, '0');
        const minutes = String(pointTime.getMinutes()). padStart(2, '0');
        const seconds = String(pointTime.getSeconds()).padStart(2, '0');
        const timestamp = `${year}-${month}-${date}T${hours}:${minutes}:${seconds}`;

        try {
          const response = await axios.post(
            `${LSTM_API_URL}/buffer/add`,
            {
              user_id: userId,
              data_point: {
                timestamp: timestamp,
                heart_rate: parseFloat(hrValues[i]),
                respiration_rate: parseFloat(respValues[i])
              }
            },
            {
              headers: { 'Content-Type': 'application/json' },
              timeout: 10000
            }
          );
          
          successCount++;

          // ✅ NEW: Capture prediction if buffer became ready
          if (response.data.status === 'PREDICTED') {
            console.log('✅ Got prediction during buffer add:', response.data);
            capturedPrediction = response. data;
            // Don't break - continue adding remaining points
          }
          
          // Small delay between requests
          if (i < hrValues.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        } catch (err) {
          console.warn(`⚠️ Error adding point ${i + 1}:`, err.response?.status, err.message);
          
          if (err.response?.status === 422) {
            console.error('❌ Invalid data format.  Skipping remaining points.');
            break;
          }
        }
      }

      console. log(`✅ Successfully added ${successCount}/${hrValues.length} data points`);

      // ✅ NEW: Return prediction if we got one, otherwise return buffer status
      if (capturedPrediction) {
        console.log('📊 Returning captured prediction from buffer');
        return capturedPrediction;
      }

      // Otherwise get final buffer status
      const status = await this.getBufferStatus(userId);
      return status;
    } catch (error) {
      console.error('❌ Error adding multiple data points:', error. message);
      throw error;
    }
  },

  // Simplified predict method - uses /buffer/add endpoint
  async predict(userId, heartRate, respiratoryRate) {
    try {
      console.log('🤖 Requesting stress prediction via buffer add...');

      const now = new Date();
      const timestamp = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + 'T' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');

      const response = await axios.post(
        `${LSTM_API_URL}/buffer/add`,
        {
          user_id: userId,
          data_point: {
            timestamp: timestamp,
            heart_rate: parseFloat(heartRate),
            respiration_rate: parseFloat(respiratoryRate)
          }
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        }
      );

      const data = response.data;
      
      if (data.status === 'PREDICTED') {
        console.log('✅ Got prediction:', data);
        return {
          status: 'SUCCESS',
          prediction: data.prediction,
          stress_probability: data.stress_probability,
          confidence: data.confidence,
          message: data.message
        };
      } else if (data.status === 'BUFFERING') {
        console.log('⏳ Still buffering:', data. message);
        return {
          status: 'BUFFERING',
          message: data.message,
          progress: data.message
        };
      } else {
        console.warn('⚠️ Unexpected status:', data. status);
        return data;
      }

    } catch (error) {
      console.error('❌ Error getting prediction:', error.message);
      throw error;
    }
  },

  // Clear user's buffer (optional cleanup)
  async clearBuffer(userId) {
    try {
      const response = await axios.delete(
        `${LSTM_API_URL}/buffer/clear/${userId}`,
        { timeout: 10000 }
      );

      console.log('✅ Buffer cleared for user:', userId);
      return response.data;
    } catch (error) {
      console.error('❌ Error clearing buffer:', error. message);
      throw error;
    }
  },

  // Get model info (optional - to check what model is running)
  async getModelInfo() {
    try {
      const response = await axios.get(
        `${LSTM_API_URL}/model/info`,
        { timeout: 10000 }
      );

      return response.data;
    } catch (error) {
      console.error('❌ Error getting model info:', error.message);
      throw error;
    }
  },

  // Health check
  async healthCheck() {
    try {
      const response = await axios.get(
        `${LSTM_API_URL}/health`,
        { timeout: 5000 }
      );

      return response.data;
    } catch (error) {
      console.error('❌ Health check failed:', error.message);
      throw error;
    }
  }
};