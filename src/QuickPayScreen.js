// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import { validateAddresses, validatePaymentID, WalletErrorCode } from 'turtlecoin-wallet-backend';

import {
    View, Text, ScrollView,
} from 'react-native';

import { Input } from 'react-native-elements';

import Config from './Config';

import { Globals } from './Globals';
import { Hr, BottomButton } from './SharedComponents';
import { toAtomic, fromAtomic } from './Fee';
import { validAmount } from './Utilities';

export class QuickPayScreen extends React.Component {
    static navigationOptions = ({ screenProps }) => ({
        title: 'Quick Pay',
        headerTitleStyle: {
            fontWeight: 'bold',
            color: screenProps.theme.primaryColour,
        },
        headerTransparent: true,
        headerTintColor: screenProps.theme.primaryColour,
        tabBarOptions: {
            activeBackgroundColor: screenProps.theme.backgroundColour,
            inactiveBackgroundColor: screenProps.theme.backgroundColour,
            activeTintColor: screenProps.theme.primaryColour,
            inactiveTintColor: screenProps.theme.slightlyMoreVisibleColour,
        }
    });

    constructor(props) {
        super(props);

        this.state = {
            address: '',
            paymentID: '',
            amount: '',
            addressError: '',
            paymentIDError: '',
            amountError: '',
            unlockedBalance: 0,
            continueEnabled: false,
        };

        this.updateBalance();
    }

    async updateBalance() {
        const [unlockedBalance] = await Globals.wallet.getBalance();
        this.setState({ unlockedBalance });
    }

    handleAddressChange = (text) => {
        this.setState({ address: text, addressError: '' }, () => this.validateAll());
    }

    handlePaymentIDChange = (text) => {
        this.setState({ paymentID: text, paymentIDError: '' }, () => this.validateAll());
    }

    handleAmountChange = (text) => {
        this.setState({ amount: text, amountError: '' }, () => this.validateAll());
    }

    validateAll = async () => {
        let isValid = true;
        const errors = {};

        // Validar dirección
        if (!this.state.address.trim()) {
            errors.addressError = 'Address is required';
            isValid = false;
        } else {
            // Deshabilitar paymentID si es dirección integrada
            if (this.state.address.length === Config.integratedAddressLength) {
                this.setState({ paymentID: '', paymentIDEnabled: false });
            }

            const addressResult = await validateAddresses([this.state.address], true, Config);
            if (addressResult.errorCode !== WalletErrorCode.SUCCESS) {
                errors.addressError = 'Invalid address format';
                isValid = false;
            }
        }

        // Validar Payment ID solo si no está vacío
        if (this.state.paymentID.trim()) {
            const paymentIDResult = validatePaymentID(this.state.paymentID);
            if (paymentIDResult.errorCode !== WalletErrorCode.SUCCESS) {
                errors.paymentIDError = 'Invalid Payment ID format';
                isValid = false;
            }
        }

        // Validar amount
        if (!this.state.amount.trim()) {
            errors.amountError = 'Amount is required';
            isValid = false;
        } else {
            const [valid, error] = validAmount(this.state.amount, this.state.unlockedBalance);
            if (!valid) {
                errors.amountError = error;
                isValid = false;
            }
        }

        this.setState({ ...errors, continueEnabled: isValid });

        return isValid;
    }

    handleSendPayment = async () => {
        const isValid = await this.validateAll();
        if (!isValid) {
            return;
        }

        const payee = {
            nickname: 'Quick Pay',
            address: this.state.address,
            paymentID: this.state.paymentID || '',
        };

        // Usar toAtomic directamente, igual que hace TransferScreen con amountAtomic: toAtomic(text)
        const amountAtomic = toAtomic(Number(this.state.amount.replace(/,/g, '')));

        this.props.navigation.navigate('Confirm', {
            payee,
            amount: amountAtomic,
            sendAll: false,
            fromQuickPay: true,   // señal para que ConfirmScreen y SendTransactionScreen
                                  // usen las rutas correctas del QuickPayNavigator
        });
    }

    render() {
        return (
            <View style={{ flex: 1, backgroundColor: this.props.screenProps.theme.backgroundColour }}>
                <ScrollView
                    style={{ flex: 1, marginTop: 60 }}
                    scrollEnabled={true}
                    contentInset={{ bottom: 100 }}
                >
                    <View style={{ marginTop: 10 }}>
                        <Text style={{
                            fontSize: 18,
                            color: this.props.screenProps.theme.primaryColour,
                            fontWeight: 'bold',
                            marginLeft: 20,
                            marginBottom: 10,
                        }}>
                            Send payment to a new address
                        </Text>

                        <Text style={{
                            fontSize: 14,
                            color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            marginLeft: 20,
                            marginRight: 20,
                            marginBottom: 20,
                        }}>
                            Enter the recipient's address, amount, and optional Payment ID. This address will not be saved to your contact list.
                        </Text>

                        <Hr />

                        {/* Balance Display */}
                        <View style={{ marginLeft: 20, marginRight: 20, marginBottom: 15 }}>
                            <Text style={{
                                fontSize: 14,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}>
                                Available Balance: {fromAtomic(this.state.unlockedBalance)} {Config.ticker}
                            </Text>
                        </View>

                        {/* Address Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 5,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.addressError
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Recipient Address"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter recipient address"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 12,
                            }}
                            value={this.state.address}
                            onChangeText={this.handleAddressChange}
                            multiline={true}
                            numberOfLines={3}
                            errorMessage={this.state.addressError}
                        />

                        {/* Amount Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 5,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.amountError
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Amount"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter amount to send"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 30,
                            }}
                            rightIcon={
                                <Text style={{
                                    fontSize: 30,
                                    marginRight: 10,
                                    color: this.props.screenProps.theme.primaryColour,
                                }}>
                                    {Config.ticker}
                                </Text>
                            }
                            value={this.state.amount}
                            onChangeText={this.handleAmountChange}
                            keyboardType="numeric"
                            errorMessage={this.state.amountError}
                        />

                        {/* Payment ID Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 5,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.paymentIDError
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Payment ID (Optional)"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter payment ID if required"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 12,
                            }}
                            value={this.state.paymentID}
                            onChangeText={this.handlePaymentIDChange}
                            multiline={true}
                            numberOfLines={2}
                            errorMessage={this.state.paymentIDError}
                        />

                        <Hr />

                        <View style={{ marginLeft: 20, marginRight: 20, marginTop: 10 }}>
                            <Text style={{
                                fontSize: 12,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                                fontStyle: 'italic',
                            }}>
                                Note: This payment will not be saved to your contact list. Only the addresses and payment IDs you explicitly save to Recipients will appear there.
                            </Text>
                        </View>
                    </View>
                </ScrollView>

                <BottomButton
                    title="Continue"
                    onPress={this.handleSendPayment}
                    isLoading={false}
                    disabled={!this.state.continueEnabled}
                    screenProps={this.props.screenProps}
                />
            </View>
        );
    }
}
