import api, { USE_MOCK, mockRequest } from "./api";
import { mockCustomers } from "../data/mockCustomers";
import { mockOrders } from "../data/mockOrders";

const ADDRESS_STORAGE_KEY = "nivaas_saved_addresses";

const DEFAULT_ADDRESSES = [
  {
    _id: "addr-1",
    label: "Home",
    fullName: "Ananya Sharma",
    phone: "9820145101",
    line1: "402 Sea Breeze, Pali Hill",
    line2: "Bandra West",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
    isDefault: true,
  },
  {
    _id: "addr-2",
    label: "Office",
    fullName: "Ananya Sharma",
    phone: "9820145101",
    line1: "Level 8, One BKC, Bandra Kurla Complex",
    line2: "",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400051",
    isDefault: false,
  },
];

let customersStore = [...mockCustomers];

// Convert backend address format into frontend format
function normalizeAddress(address) {
  if (!address) return null;

  const addressType = address.addressType || "home";

  return {
    _id: address._id,
    label:
      addressType.charAt(0).toUpperCase() + addressType.slice(1),
    fullName: address.fullName,
    phone: address.phone,
    line1: address.addressLine,
    line2: address.landmark || "",
    city: address.city,
    state: address.state,
    pincode: address.postalCode,
    country: address.country || "India",
    isDefault: address.isDefault,
  };
}

// Convert frontend form data into backend format
function prepareAddress(address) {
  const label = (address.label || "Home").toLowerCase();

  const addressType = ["home", "work", "other"].includes(label)
    ? label
    : "other";

  return {
    fullName: address.fullName?.trim(),
    phone: address.phone?.trim(),
    addressLine: address.line1?.trim(),
    landmark: address.line2?.trim() || "",
    city: address.city?.trim(),
    state: address.state?.trim(),
    postalCode: address.pincode?.trim(),
    country: address.country || "India",
    addressType,
    isDefault: Boolean(address.isDefault),
  };
}

function readSavedAddresses() {
  try {
    const raw = localStorage.getItem(ADDRESS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_ADDRESSES;
  } catch {
    return DEFAULT_ADDRESSES;
  }
}

function writeSavedAddresses(list) {
  try {
    localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore local storage errors
  }
}

// GET: Fetch logged-in customer's addresses
export async function getAddresses() {
  if (!USE_MOCK) {
    const { data } = await api.get("/addresses");

    return (data.addresses || []).map(normalizeAddress);
  }

  return mockRequest(() => readSavedAddresses());
}

// POST: Add a new address
export async function addAddress(address) {
  if (!USE_MOCK) {
    const { data } = await api.post(
      "/addresses",
      prepareAddress(address)
    );

    return normalizeAddress(data.address);
  }

  return mockRequest(() => {
    const list = readSavedAddresses();

    const newAddr = {
      ...address,
      _id: `addr-${Date.now()}`,
    };

    const updated = newAddr.isDefault
      ? [
          newAddr,
          ...list.map((item) => ({
            ...item,
            isDefault: false,
          })),
        ]
      : [...list, newAddr];

    writeSavedAddresses(updated);

    return newAddr;
  });
}

// PUT: Update an existing address
export async function updateAddress(id, address) {
  if (!USE_MOCK) {
    const { data } = await api.put(
      `/addresses/${id}`,
      prepareAddress(address)
    );

    return normalizeAddress(data.address);
  }

  return mockRequest(() => {
    const list = readSavedAddresses();

    const updated = list.map((item) => {
      if (item._id === id) {
        return { ...item, ...address };
      }

      return address.isDefault
        ? { ...item, isDefault: false }
        : item;
    });

    writeSavedAddresses(updated);

    return updated.find((item) => item._id === id);
  });
}

// PATCH: Set an address as default
export async function setDefaultAddress(id) {
  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/addresses/${id}/default`
    );

    return normalizeAddress(data.address);
  }

  return mockRequest(() => {
    const updated = readSavedAddresses().map((item) => ({
      ...item,
      isDefault: item._id === id,
    }));

    writeSavedAddresses(updated);

    return updated.find((item) => item._id === id);
  });
}

// DELETE: Delete an address
export async function deleteAddress(id) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/addresses/${id}`);
    return data;
  }

  return mockRequest(() => {
    const list = readSavedAddresses().filter(
      (item) => item._id !== id
    );

    writeSavedAddresses(list);

    return { deleted: true };
  });
}

// Admin customer endpoints

export async function getCustomers() {
  if (!USE_MOCK) {
    const { data } = await api.get("/users/customers");
    return Array.isArray(data) ? data : data.customers || [];
  }

  return mockRequest(() => [...customersStore]);
}

export async function getCustomerDetails(id) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/users/customers/${id}`);
    return data;
  }

  return mockRequest(() => {
    const customer = customersStore.find(
      (item) => item._id === id
    );

    const orders = mockOrders.filter(
      (order) => order.customerId === id
    );

    return { customer, orders };
  });
}


/**
 * Toggle customer active/suspended status.
 */
export async function toggleCustomerStatus(id) {
  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/users/customers/${id}/status`
    );

    return data.customer;
  }

  return mockRequest(() => {
    const idx = customersStore.findIndex(
      (item) => item._id === id
    );

    if (idx === -1) {
      throw new Error("Customer not found");
    }

    customersStore[idx] = {
      ...customersStore[idx],
      isActive: !customersStore[idx].isActive,
    };

    return customersStore[idx];
  });
}

