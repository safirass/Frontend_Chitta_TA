import axios from 'axios';

// const HC_GATEWAY_API = 'https://api.hcgateway.shuchir.dev';
const HC_GATEWAY_API = 'http://192.168.130.33:3000';

export const sleepDataService = {
  // Login to HCGateway
  async loginToHCGateway(username, password) {
    try {
      console.log('📡 Attempting HCGateway login with:', username);
      
      const response = await axios.post(
        `${HC_GATEWAY_API}/api/v2/login`,
        {
          username: username,
          password: password
        },
        {
          timeout: 10000
        }
      );
      
      console.log('✅ HCGateway login successful:', response.data);
      
      // Use username as userId if user_id is not in response
      const userId = response.data.user_id || username;
      
      return {
        token: response.data.token,
        userId: userId,
        refreshToken: response.data.refresh,
        expiry: response.data.expiry,
        nama: response.data.nama,
        role: response.data.role,
        whatsapp: response.data.whatsapp,
        email: response.data.email,
        fakultas: response.data.fakultas,
        jurusan: response.data.jurusan,
        semester: response.data.semester,
        jenisKelamin: response.data.jenisKelamin,
      };
    } catch (error) {
      console.error('❌ HCGateway login error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get all sleep data
  async getSleepData(token) {
    try {
      console.log('📡 Fetching sleep data with token...');
      
      const response = await axios.post(
        `${HC_GATEWAY_API}/api/v2/fetch/sleepSession`,
        {
          queries: {}
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );
      
      console.log('✅ Sleep data received:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error fetching sleep data:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get heart rate data
  async getHeartRateData(token) {
    try {
      console.log('📡 Fetching heart rate data...');

      const response = await axios.post(
        `${HC_GATEWAY_API}/api/v2/fetch/heartRate`,
        { queries: {} },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const data = response.data || [];
      console.log('✅ Heart rate:', data.length, 'records');
      return data;
    } catch (error) {
      console.error('❌ HR fetch error:', error.message);
      return [];
    }
  },

  // Get respiratory rate data
  async getRespiratoryRateData(token) {
    try {
      console.log('📡 Fetching respiratory rate data...');

      const response = await axios.post(
        `${HC_GATEWAY_API}/api/v2/fetch/respiratoryRate`,
        { queries: {} },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const data = response.data || [];
      console.log('✅ Respiratory rate:', data.length, 'records');
      return data;
    } catch (error) {
      console.error('❌ RR fetch error:', error.message);
      return [];
    }
  },

  // Get vital signs and extract values for LSTM
  async getVitalSignsForLSTM(token) {
    try {
      console.log('📊 Fetching vital signs for LSTM...');

      const [hrData, rrData] = await Promise.all([
        this.getHeartRateData(token),
        this.getRespiratoryRateData(token)
      ]);

      // Extract just the values
      const hrValues = hrData.map(item => item.value || 0);
      const rrValues = rrData.map(item => item.value || 0);

      console.log(`✅ Got ${hrValues.length} HR and ${rrValues.length} RR values`);

      return {
        hr_values: hrValues,
        resp_values: rrValues
      };
    } catch (error) {
      console.error('❌ Error getting vital signs:', error.message);
      throw error;
    }
  },

  // Get sleep data by date range
  async getSleepDataByDateRange(token, startDate, endDate) {
    try {
      const response = await axios.post(
        `${HC_GATEWAY_API}/api/v2/fetch/sleepSession`,
        {
          queries: {
            start: { $gte: startDate.toISOString() },
            end: { $lte: endDate.toISOString() }
          }
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          timeout: 10000
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching sleep data by date range:', error.message);
      throw error;
    }
  },

  // Parse sleep duration in hours
  parseSleepDuration(sleepSession) {
    if (!sleepSession || !sleepSession.start || !sleepSession.end) {
      return 0;
    }
    
    const startTime = new Date(sleepSession.start);
    const endTime = new Date(sleepSession.end);
    const durationMs = endTime - startTime;
    const durationHours = durationMs / (1000 * 60 * 60);
    
    return parseFloat(durationHours.toFixed(2));
  },

  // Calculate average sleep
  calculateAverageSleep(sleepDataArray) {
    if (!sleepDataArray || sleepDataArray.length === 0) return 0;
    
    const totalHours = sleepDataArray.reduce((sum, sleep) => {
      return sum + this.parseSleepDuration(sleep);
    }, 0);
    
    return parseFloat((totalHours / sleepDataArray.length).toFixed(2));
  },

  // Format date to readable string
  formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  },

  // Format time to readable string
  formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('id-ID', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }
};